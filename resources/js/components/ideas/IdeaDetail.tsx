import { router } from '@inertiajs/react';
import { ChevronLeft, FileOutput, Trash2 } from 'lucide-react';
import { type Ref, useImperativeHandle, useState } from 'react';
import { useAudioRecorder } from '@/components/editor/audio-recorder-provider';
import { Button } from '@/components/ui/button';
import type { WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { request } from '@/lib/json-request';
import { convert, destroy } from '@/routes/ideas';
import { ConvertIdeaDialog } from './ConvertIdeaDialog';
import { IdeaEditor } from './IdeaEditor';
import { type Idea, useIdeaDraft } from './useIdeaDraft';

export function IdeaDetail({
    idea,
    userId,
    workspaces,
    onSaved,
    back,
    ref,
    switching,
}: {
    idea: Idea;
    switching: boolean;
    userId: number;
    workspaces: WorkspaceSummary[];
    onSaved: () => void;
    back: () => void;
    ref: Ref<{ flush: () => Promise<number> }>;
}) {
    const draft = useIdeaDraft(idea, userId, onSaved);
    const [dialog, setDialog] = useState(false);
    const [error, setError] = useState('');
    const [deleting, setDeleting] = useState(false);
    const { busy } = useAudioRecorder();
    useImperativeHandle(ref, () => ({ flush: draft.flush }), [draft.flush]);
    async function remove() {
        if (!window.confirm('Idee und zugehörige Aufnahmen endgültig löschen?')) return;
        setDeleting(true);
        try {
            const version = await draft.flush();
            await request(destroy(idea.id), { version });
            draft.discard();
            onSaved();
            back();
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Löschen fehlgeschlagen.');
            setDeleting(false);
        }
    }
    return (
        <section className="min-w-0" inert={switching || deleting}>
            <div className="flex min-h-14 items-center gap-2 border-b border-neutral-300 px-3 md:px-5 dark:border-neutral-700">
                <Button
                    className="md:hidden"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Zurück zu Ideen"
                    onClick={back}
                >
                    <ChevronLeft />
                </Button>
                <span className="mr-auto truncate text-xs text-muted-foreground" aria-live="polite">
                    {draft.error
                        ? 'Nicht gespeichert'
                        : draft.saving
                          ? 'Speichert …'
                          : draft.title
                            ? 'Gespeichert'
                            : 'Neue Idee'}
                </span>
                <Button
                    variant="outline"
                    size="sm"
                    disabled={busy || deleting || draft.saving || !draft.title || !!draft.error}
                    onClick={() => setDialog(true)}
                >
                    <FileOutput />
                    In Seite umwandeln
                </Button>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Idee löschen"
                    disabled={busy || deleting}
                    onClick={remove}
                >
                    <Trash2 />
                </Button>
            </div>
            {(draft.error || error) && (
                <div role="alert" className="flex flex-wrap items-center gap-2 p-3 text-sm text-destructive">
                    {draft.error || error}
                    {draft.error && (
                        <>
                            <Button variant="outline" size="sm" onClick={() => void draft.flush().catch(() => {})}>
                                Erneut versuchen
                            </Button>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    if (
                                        window.confirm('Lokale Änderungen verwerfen und gespeicherte Idee neu laden?')
                                    ) {
                                        draft.discard();
                                        window.location.reload();
                                    }
                                }}
                            >
                                Neu laden
                            </Button>
                        </>
                    )}
                </div>
            )}
            <IdeaEditor
                id={idea.id}
                title={draft.title}
                content={draft.content}
                onChange={draft.change}
                focus={!idea.title}
            />
            {dialog && (
                <ConvertIdeaDialog
                    initialTitle={draft.title}
                    workspaces={workspaces.filter((w) => w.role === 'owner' || w.role === 'editor')}
                    close={() => setDialog(false)}
                    submit={async (data) => {
                        const version = await draft.flush();
                        const { url } = await request<{ url: string }>(convert(idea.id), { ...data, version });
                        draft.discard();
                        router.visit(url, { replace: true });
                    }}
                />
            )}
        </section>
    );
}
