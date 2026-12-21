import { Head } from '@inertiajs/react';
import { Lightbulb } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { IdeaDetail } from '@/components/ideas/IdeaDetail';
import { IdeaList } from '@/components/ideas/IdeaList';
import type { Idea } from '@/components/ideas/useIdeaDraft';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { request } from '@/lib/json-request';
import { page, show, store } from '@/routes/ideas';

export default function Ideas({ userId, workspaces }: { userId: number; workspaces: WorkspaceSummary[] }) {
    const [selected, setSelected] = useState<Idea | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [refresh, setRefresh] = useState(0);
    const detail = useRef<{ flush: () => Promise<number> }>(null);
    const saved = useCallback(() => setRefresh((value) => value + 1), []);
    const open = useCallback(async (id?: string | null) => {
        setBusy(true);
        setError('');
        try {
            await detail.current?.flush();
            const idea = id === null ? null : await request<Idea>(id ? show(id) : store());
            setSelected(idea);
            window.history.replaceState(
                window.history.state,
                '',
                idea ? page.url({ query: { idea: idea.id } }) : page.url(),
            );
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Idee konnte nicht geöffnet werden.');
        } finally {
            setBusy(false);
        }
    }, []);
    useEffect(() => {
        const initial = new URLSearchParams(location.search).get('idea');
        if (initial) void open(initial);
    }, [open]);
    return (
        <>
            <Head title="Ideen" />
            <WorkspaceShell workspaces={workspaces}>
                {error && (
                    <p role="alert" className="p-3 text-sm text-destructive">
                        {error}
                    </p>
                )}
                <div className="grid min-h-[calc(100svh-3.5rem)] bg-background md:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]">
                    <IdeaList
                        refresh={refresh}
                        selected={selected?.id}
                        busy={busy}
                        open={(id) => {
                            if (!id || selected?.id !== id) void open(id);
                        }}
                    />
                    {selected ? (
                        <IdeaDetail
                            key={selected.id}
                            ref={detail}
                            switching={busy}
                            idea={selected}
                            userId={userId}
                            workspaces={workspaces}
                            onSaved={saved}
                            back={() => void open(null)}
                        />
                    ) : (
                        <div className="hidden flex-col items-center justify-center gap-3 text-muted-foreground md:flex">
                            <Lightbulb className="size-8" strokeWidth={1.4} />
                            <p className="text-sm">Wähle eine Idee aus oder erstelle eine neue.</p>
                        </div>
                    )}
                </div>
            </WorkspaceShell>
        </>
    );
}
