import { Link } from '@inertiajs/react';
import { PanelLeftClose, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { filterEntriesByTitle } from '@/components/views/filterCollectionTitles';
import { show as articleIcon } from '@/routes/articles/icon';
import { show as showCollection } from '@/routes/collections';
import { index as collectionNavigation } from '@/routes/collections/navigation';
import { show as showPublicArticle } from '@/routes/public-articles';
import { articleNavigationProps } from './navigationPath';
import type { WorkspaceSummary } from './types';

type Entry = {
    id: number;
    title: string;
    icon: string | null;
    icon_type: 'emoji' | 'lucide' | 'upload' | null;
    public_id: string;
};
type Response = { entries: Entry[] };

type Props = {
    workspace: WorkspaceSummary;
    collection: { id: number; name: string };
    activeId: number;
    open: boolean;
    onClose: () => void;
};

export function CollectionNavigator({ workspace, collection, activeId, open, onClose }: Props) {
    const { t } = useTranslation(['navigation', 'common']);
    const [query, setQuery] = useState('');
    const [entries, setEntries] = useState<Entry[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(false);
    const [retry, setRetry] = useState(0);
    const activeRef = useRef<HTMLAnchorElement>(null);
    const lastScrolled = useRef<number | null>(null);
    const requestId = useRef(0);
    const { id: workspaceId, slug } = workspace;
    const collectionId = collection.id;

    // biome-ignore lint/correctness/useExhaustiveDependencies: Retrying must repeat the same request.
    useEffect(() => {
        if (!open) return;
        const controller = new AbortController();
        const currentRequest = ++requestId.current;
        lastScrolled.current = null;
        setLoading(true);
        setError(false);
        setEntries([]);
        void fetch(collectionNavigation.url({ workspace: slug, collection: collectionId }), {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) throw new Error('Collection navigation failed');
                return response.json() as Promise<Response>;
            })
            .then((result) => {
                if (currentRequest === requestId.current) setEntries(result.entries);
            })
            .catch(() => {
                if (!controller.signal.aborted && currentRequest === requestId.current) setError(true);
            })
            .finally(() => {
                if (!controller.signal.aborted && currentRequest === requestId.current) setLoading(false);
            });
        return () => controller.abort();
    }, [open, slug, collectionId, retry]);

    const visibleEntries = filterEntriesByTitle(entries, query, t('unnamed'));
    useEffect(() => {
        if (open && lastScrolled.current !== activeId && visibleEntries.some((entry) => entry.id === activeId)) {
            activeRef.current?.scrollIntoView({ block: 'nearest' });
            lastScrolled.current = activeId;
        }
    }, [activeId, open, visibleEntries]);

    useEffect(() => {
        if (!open) return;
        function handleEscape(event: KeyboardEvent) {
            if (event.key === 'Escape' && window.matchMedia('(max-width: 1023px)').matches) onClose();
        }
        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [open, onClose]);

    if (!open) return null;
    return (
        <>
            <button
                type="button"
                aria-label={t('collection.close')}
                className="fixed inset-0 z-30 bg-black/30 lg:hidden"
                onClick={onClose}
            />
            <aside
                id="collection-navigation"
                aria-label={t('collection.entries', { name: collection.name })}
                className="fixed inset-y-0 left-0 z-40 flex w-72 max-w-[90vw] flex-col border-r border-neutral-300 bg-background shadow-lg lg:sticky lg:top-0 lg:h-svh lg:shrink-0 lg:self-start lg:shadow-none dark:border-neutral-700"
            >
                <div className="flex items-center gap-1 border-b border-neutral-300 px-3 py-2 dark:border-neutral-700">
                    <Link
                        href={showCollection({ workspace, collection })}
                        className="min-w-0 flex-1 truncate text-sm font-medium hover:underline"
                    >
                        {collection.name}
                    </Link>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={onClose}
                        aria-label={t('collection.close')}
                    >
                        <PanelLeftClose />
                    </Button>
                </div>
                <div className="relative p-3">
                    <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute top-5 left-5 size-4 text-muted-foreground"
                    />
                    <Input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
                                event.preventDefault();
                                event.stopPropagation();
                                setQuery('');
                            }
                        }}
                        aria-label={t('collection.search')}
                        placeholder={t('collection.placeholder')}
                        className="pl-8"
                    />
                </div>
                <nav aria-label={t('collection.list')} className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
                    {visibleEntries.map((entry) => (
                        <Link
                            key={entry.id}
                            ref={entry.id === activeId ? activeRef : undefined}
                            href={showPublicArticle(entry.public_id)}
                            preserveState
                            only={articleNavigationProps('articles/show', workspaceId, workspaceId)}
                            aria-current={entry.id === activeId ? 'page' : undefined}
                            className={`flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent/50 ${entry.id === activeId ? 'bg-accent font-medium' : ''}`}
                        >
                            <ArticleIcon
                                article={entry}
                                uploadUrl={articleIcon.url({ workspace, article: entry })}
                                loading="lazy"
                            />
                            <span className="truncate">{entry.title || t('unnamed')}</span>
                        </Link>
                    ))}
                    {loading && (
                        <p role="status" className="px-2 py-3 text-sm text-muted-foreground">
                            {t('collection.loading')}
                        </p>
                    )}
                    {!loading && !error && visibleEntries.length === 0 && (
                        <p className="px-2 py-3 text-sm text-muted-foreground">{t('collection.empty')}</p>
                    )}
                    {error && (
                        <div role="alert" className="px-2 py-3 text-sm text-destructive">
                            {t('collection.failed')}{' '}
                            <Button
                                type="button"
                                variant="link"
                                size="sm"
                                onClick={() => setRetry((value) => value + 1)}
                            >
                                {t('common:retry')}
                            </Button>
                        </div>
                    )}
                </nav>
            </aside>
        </>
    );
}
