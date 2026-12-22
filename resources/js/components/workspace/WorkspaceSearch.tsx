import { router, usePage } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { bibleTranslationName } from '@/components/editor/bible-translations';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { Button } from '@/components/ui/button';
import { CommandDialog } from '@/components/ui/command';
import { Kbd } from '@/components/ui/kbd';
import { Switch } from '@/components/ui/switch';
import { articleNavigationProps } from '@/components/workspace/navigationPath';
import { PageSearch } from '@/components/workspace/PageSearch';
import { SearchFiltersBar } from '@/components/workspace/SearchFiltersBar';
import { SearchPreview } from '@/components/workspace/SearchPreview';
import type { SearchFilters, SearchResult } from '@/components/workspace/searchTypes';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { search as articleSearch } from '@/routes/articles';
import { index as globalSearch } from '@/routes/global-search';
import { show as showPublicArticle } from '@/routes/public-articles';
import { useShortcutModifier } from './useShortcutModifier';

interface WorkspaceSearchProps {
    workspace?: WorkspaceSummary;
    workspaces?: WorkspaceSummary[];
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    onSelect?: (result: SearchResult) => void;
    openInModal?: boolean;
    onOpenInModalChange?: (open: boolean) => void;
}

export function WorkspaceSearch({
    workspace,
    workspaces = [],
    open,
    onOpenChange,
    onSelect,
    openInModal,
    onOpenInModalChange,
}: WorkspaceSearchProps) {
    const { t } = useTranslation('navigation');
    const modifier = useShortcutModifier();
    const modalSwitchId = useId();
    const { component, props: pageProps } = usePage<{ workspace?: WorkspaceSummary }>();
    const [internalOpen, setInternalOpen] = useState(false);
    const isSearchOpen = open ?? internalOpen;
    const setIsSearchOpen = onOpenChange ?? setInternalOpen;
    const [query, setQuery] = useState('');
    const [filters, setFilters] = useState<SearchFilters>({
        workspace: 'all',
        titleOnly: false,
        parent: null,
        dateField: 'edited',
        dateFrom: '',
        dateTo: '',
    });
    const [results, setResults] = useState<SearchResult[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [semanticSearchFailed, setSemanticSearchFailed] = useState(false);
    const [searchFailed, setSearchFailed] = useState(false);

    useEffect(() => {
        function openSearch(event: KeyboardEvent): void {
            if (!event.shiftKey && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                setIsSearchOpen(true);
            }
        }

        if (onSelect) return;
        window.addEventListener('keydown', openSearch);

        return () => window.removeEventListener('keydown', openSearch);
    }, [onSelect, setIsSearchOpen]);

    useEffect(() => {
        if ((onSelect && !workspace) || query.trim().length < 2) {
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
                const url =
                    onSelect && workspace
                        ? articleSearch.url(workspace, { query: { q: query.trim() } })
                        : globalSearch.url({
                              query: {
                                  q: query.trim(),
                                  ...(filters.workspace === 'all' ? {} : { workspace_id: filters.workspace }),
                                  ...(filters.titleOnly ? { title_only: '1' } : {}),
                                  ...(filters.parent ? { parent_id: filters.parent.id } : {}),
                                  ...(filters.dateFrom ? { date_from: filters.dateFrom } : {}),
                                  ...(filters.dateTo ? { date_to: filters.dateTo } : {}),
                                  ...(filters.dateFrom || filters.dateTo
                                      ? {
                                            date_field: filters.dateField,
                                            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                                        }
                                      : {}),
                              },
                          });
                const response = await fetch(url, {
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
    }, [query, workspace, filters, onSelect]);

    return (
        <>
            {!onSelect && (
                <Button
                    className="mt-4 w-full justify-start bg-transparent text-stone-400 border py-1"
                    onClick={() => setIsSearchOpen(true)}
                    variant="outline"
                >
                    <Search aria-hidden="true" />
                    {t('sidebar.search')}
                    <Kbd className="ml-auto">{`${modifier} K`}</Kbd>
                </Button>
            )}
            <CommandDialog
                description={
                    onSelect
                        ? 'Durchsuche Dokumente im aktuellen Workspace.'
                        : 'Durchsuche deine Dokumente und Bibelstellen.'
                }
                onOpenChange={setIsSearchOpen}
                open={isSearchOpen}
                title="Dokumente durchsuchen"
                className={!onSelect ? 'top-[12%] sm:max-w-4xl' : undefined}
            >
                <PageSearch
                    remote
                    query={query}
                    onQueryChange={setQuery}
                    autoFocus
                    label="Dokumente durchsuchen"
                    placeholder="Dokumente oder Bibelstellen durchsuchen …"
                    message={
                        onSelect && !workspace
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
                        icon: (
                            <ArticleIcon
                                article={result}
                                uploadUrl={result.icon_url ?? undefined}
                                className="size-5 shrink-0"
                            />
                        ),
                        detail: [
                            !onSelect && result.workspace_name,
                            result.heading_path,
                            result.excerpt,
                            result.translation && bibleTranslationName(result.translation),
                        ]
                            .filter(Boolean)
                            .join(' · '),
                    }))}
                    preview={!onSelect ? (value) => <SearchPreview result={results[Number(value)]} /> : undefined}
                    onSelect={(value) => {
                        const result = results[Number(value)];
                        if (!result) return;
                        if (onSelect) onSelect(result);
                        else {
                            const path = showPublicArticle.url(result.public_id);
                            const fragment = result.block_id ? `#b=${encodeURIComponent(result.block_id)}` : '';
                            if (fragment && window.location.pathname === path) {
                                if (window.location.hash === fragment) {
                                    document
                                        .getElementById(`block-${result.block_id}`)
                                        ?.scrollIntoView({ block: 'center' });
                                } else {
                                    window.location.hash = fragment;
                                }
                            } else {
                                router.visit(`${path}${fragment}`, {
                                    only: articleNavigationProps(
                                        component,
                                        pageProps.workspace?.id,
                                        result.workspace_id,
                                    ),
                                });
                            }
                        }
                        setIsSearchOpen(false);
                    }}
                >
                    {!onSelect && <SearchFiltersBar filters={filters} onChange={setFilters} workspaces={workspaces} />}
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
