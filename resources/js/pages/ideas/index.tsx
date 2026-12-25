import { Head, router } from '@inertiajs/react';
import i18n from 'i18next';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IdeaDetail } from '@/components/ideas/IdeaDetail';
import { IdeaList } from '@/components/ideas/IdeaList';
import type { Idea } from '@/components/ideas/useIdeaDraft';
import { IllustratedEmptyState } from '@/components/ui/illustrated-empty-state';
import { useMobileSidebar } from '@/components/workspace/useMobileSidebar';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { request } from '@/lib/json-request';
import { page, show, store } from '@/routes/ideas';
import ideasFlow from '../../../images/undraw_ideas-flow_lwpa.svg';

export default function Ideas({ userId, workspaces }: { userId: number; workspaces: WorkspaceSummary[] }) {
    const { t: tLib } = useTranslation('library');

    const mobile = useMobileSidebar();
    const [selected, setSelected] = useState<Idea | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [refresh, setRefresh] = useState(0);
    const detail = useRef<{ flush: () => Promise<number> }>(null);
    const saved = useCallback(() => setRefresh((value) => value + 1), []);
    async function open(id?: string | null) {
        setBusy(true);
        setError('');
        try {
            await detail.current?.flush();
            const idea = id === null ? null : await request<Idea>(id ? show(id) : store());
            setSelected(idea);
            const url = idea ? page.url({ query: { idea: idea.id } }) : page.url();
            const visit = { url, preserveState: true, preserveScroll: true };
            if (idea && mobile && !selected) router.push(visit);
            else router.replace(visit);
        } catch (e) {
            setError(e instanceof Error ? e.message : i18n.t('library:openIdeaError'));
        } finally {
            setBusy(false);
        }
    }
    useEffect(() => {
        const initial = new URLSearchParams(location.search).get('idea');
        if (!initial) return;
        const controller = new AbortController();
        setBusy(true);
        request<Idea>(show(initial), undefined, controller.signal)
            .then(setSelected)
            .catch((e) => {
                if (!controller.signal.aborted)
                    setError(e instanceof Error ? e.message : i18n.t('library:openIdeaError'));
            })
            .finally(() => {
                if (!controller.signal.aborted) setBusy(false);
            });
        return () => controller.abort();
    }, []);
    return (
        <>
            <Head title={tLib('ideas')} />
            <WorkspaceShell workspaces={workspaces}>
                {error && (
                    <p role="alert" className="p-3 text-sm text-destructive">
                        {error}
                    </p>
                )}
                <div className="grid grid-cols-1 min-h-[calc(100svh-3.5rem)] bg-background md:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]">
                    <IdeaList
                        mobile={mobile}
                        userId={userId}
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
                        <div className="hidden min-w-0 items-center justify-center px-6 md:flex">
                            <IllustratedEmptyState
                                image={ideasFlow}
                                width={800}
                                height={546}
                                label={tLib('pickIdea')}
                            />
                        </div>
                    )}
                </div>
            </WorkspaceShell>
        </>
    );
}
