import { router } from '@inertiajs/react';
import { ArrowLeft, FileOutput, Trash2 } from 'lucide-react';
import { type Ref, useImperativeHandle, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAudioRecorder } from '@/components/editor/audio-recorder-provider';
import { Button } from '@/components/ui/button';
import { useConfirmation } from '@/components/ui/confirm-dialog';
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
    const { t: tLib } = useTranslation('library');
    const ask = useConfirmation();

    const draft = useIdeaDraft(idea, userId, onSaved);
    const [dialog, setDialog] = useState(false);
    const [error, setError] = useState('');
    const [deleting, setDeleting] = useState(false);
    const { busy } = useAudioRecorder();
    useImperativeHandle(ref, () => ({ flush: draft.flush }), [draft.flush]);
    async function remove() {
        if (!(await ask(tLib('deleteIdeaConfirm')))) return;
        setDeleting(true);
        try {
            const version = await draft.flush();
            await request(destroy(idea.id), { version });
            draft.discard();
            onSaved();
            back();
        } catch (e) {
            setError(e instanceof Error ? e.message : tLib('deleteError'));
            setDeleting(false);
        }
    }
    return (
        <section
            className="min-w-0 max-md:col-start-1 max-md:row-start-1 max-md:h-[calc(100dvh-3.5rem)] max-md:overflow-y-auto"
            inert={switching || deleting}
        >
            <div className="flex min-h-14 items-center max-md:sticky max-md:top-0 max-md:z-20 max-md:bg-background gap-2 border-b border-neutral-300 px-3 md:px-5 dark:border-neutral-700">
                <Button
                    className="-ml-2 h-11 md:hidden"
                    variant="ghost"
                    size="sm"
                    aria-label={tLib('backIdeas')}
                    onClick={back}
                >
                    <ArrowLeft /> {tLib('ideas')}
                </Button>
                <span className="mr-auto truncate text-xs text-muted-foreground" aria-live="polite">
                    {draft.error
                        ? tLib('unsaved')
                        : draft.saving
                          ? tLib('saving')
                          : draft.title
                            ? tLib('saved')
                            : tLib('newIdea')}
                </span>
                <Button
                    variant="outline"
                    size="sm"
                    className="max-md:size-11"
                    aria-label={tLib('convert')}
                    disabled={busy || deleting || draft.saving || !draft.title || !!draft.error}
                    onClick={() => setDialog(true)}
                >
                    <FileOutput />
                    <span className="max-md:hidden">{tLib('convert')}</span>
                </Button>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    className="max-md:size-11"
                    aria-label={tLib('deleteIdea')}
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
                                {tLib('retry')}
                            </Button>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={async () => {
                                    if (await ask(tLib('discardIdea'), tLib('reload'))) {
                                        draft.discard();
                                        window.location.reload();
                                    }
                                }}
                            >
                                {tLib('reload')}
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
