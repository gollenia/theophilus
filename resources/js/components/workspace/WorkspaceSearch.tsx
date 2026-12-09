import { router, usePage } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { CommandDialog } from '@/components/ui/command';
import { Kbd } from '@/components/ui/kbd';
import { Switch } from '@/components/ui/switch';
import { articleNavigationProps } from '@/components/workspace/navigationPath';
import { PageSearch } from '@/components/workspace/PageSearch';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { search as articleSearch } from '@/routes/articles';
import { show as showPublicArticle } from '@/routes/public-articles';

interface WorkspaceSearchProps {
    workspace?: WorkspaceSummary;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    onSelect?: (result: SearchResult) => void;
    openInModal?: boolean;
    onOpenInModalChange?: (open: boolean) => void;
}

interface SearchResult {
    article_id: number;
    public_id: string;
    title: string;
    heading_path: string | null;
    excerpt: string;
}

export function WorkspaceSearch({
    workspace,
    open,
    onOpenChange,
    onSelect,
    openInModal,
    onOpenInModalChange,
}: WorkspaceSearchProps) {
    const modalSwitchId = useId();
    const { component, props: pageProps } = usePage<{ workspace?: WorkspaceSummary }>();
    const [internalOpen, setInternalOpen] = useState(false);
    const isSearchOpen = open ?? internalOpen;
    const setIsSearchOpen = onOpenChange ?? setInternalOpen;
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [semanticSearchFailed, setSemanticSearchFailed] = useState(false);
    const [searchFailed, setSearchFailed] = useState(false);

    useEffect(() => {
        function openSearch(event: KeyboardEvent): void {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                setIsSearchOpen(true);
            }
        }

        if (onSelect) return;
        window.addEventListener('keydown', openSearch);

        return () => window.removeEventListener('keydown', openSearch);
    }, [onSelect, setIsSearchOpen]);

    useEffect(() => {
        if (!workspace || query.trim().length < 2) {
            setResults([]);
            setIsSearching(false);
            setSemanticSearchFailed(false);
            setSearchFailed(false);

            return;
        }

        const controller = new AbortController();
        setResults([]);
        setIsSearching(true);
        setSearchFailed(false);
        const timeout = window.setTimeout(async () => {
            try {
                const response = await fetch(articleSearch.url(workspace, { query: { q: query.trim() } }), {
                    headers: { Accept: 'application/json' },
                    signal: controller.signal,
                });

                if (!response.ok) throw new Error('Search failed');
                const data: { data: SearchResult[]; semantic_search_failed: boolean } = await response.json();
                setResults(data.data);
                setSemanticSearchFailed(data.semantic_search_failed);
            } catch (error) {
                if ((error as Error).name !== 'AbortError') {
                    setResults([]);
                    setSemanticSearchFailed(false);
                    setSearchFailed(true);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setIsSearching(false);
                }
            }
        }, 200);

        return () => {
            controller.abort();
            window.clearTimeout(timeout);
        };
    }, [query, workspace]);

    return (
        <>
            {!onSelect && (
                <Button
                    className="mt-4 w-full justify-start bg-transparent text-stone-400 border py-1"
                    onClick={() => setIsSearchOpen(true)}
                    variant="outline"
                >
                    <Search aria-hidden="true" />
                    Suchen
                    <Kbd className="ml-auto">⌘ K</Kbd>
                </Button>
            )}
            <CommandDialog
                description="Durchsuche Dokumente im aktuellen Workspace."
                onOpenChange={setIsSearchOpen}
                open={isSearchOpen}
                title="Dokumente durchsuchen"
            >
                <PageSearch
                    remote
                    query={query}
                    onQueryChange={setQuery}
                    autoFocus
                    label="Dokumente durchsuchen"
                    placeholder={workspace ? 'Dokumente durchsuchen …' : 'Wähle zuerst einen Workspace aus'}
                    message={
                        !workspace
                            ? 'Wähle zuerst einen Workspace aus.'
                            : query.trim().length < 2
                              ? 'Mindestens zwei Zeichen eingeben.'
                              : isSearching
                                ? 'Suche läuft …'
                                : searchFailed
                                  ? 'Die Suche ist fehlgeschlagen.'
                                  : undefined
                    }
                    options={results.map((result, index) => ({
                        value: String(index),
                        label: result.title || 'Unbenannt',
                        detail: [result.heading_path, result.excerpt].filter(Boolean).join(' · '),
                    }))}
                    onSelect={(value) => {
                        const result = results[Number(value)];
                        if (!result || !workspace) return;
                        if (onSelect) onSelect(result);
                        else
                            router.visit(showPublicArticle(result.public_id), {
                                only: articleNavigationProps(component, pageProps.workspace?.id, workspace?.id),
                            });
                        setIsSearchOpen(false);
                    }}
                >
                    {onOpenInModalChange && (
                        <label htmlFor={modalSwitchId} className="flex items-center gap-2 px-3 py-2 text-sm">
                            <Switch id={modalSwitchId} checked={openInModal} onCheckedChange={onOpenInModalChange} />
                            Im Modal öffnen
                        </label>
                    )}
                    {semanticSearchFailed && !isSearching && (
                        <p role="alert" className="px-3 py-2 text-sm text-destructive">
                            Fehler bei der semantischen Suche. Die Stichwortsuche ist weiterhin verfügbar.
                        </p>
                    )}
                </PageSearch>
            </CommandDialog>
        </>
    );
}
