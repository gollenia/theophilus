import { router, usePage } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Command,
    CommandDialog,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
import { Kbd } from '@/components/ui/kbd';
import { Switch } from '@/components/ui/switch';
import { articleNavigationProps } from '@/components/workspace/navigationPath';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { search as articleSearch, show as articleShow } from '@/routes/articles';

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

            return;
        }

        const controller = new AbortController();
        const timeout = window.setTimeout(async () => {
            setIsSearching(true);

            try {
                const response = await fetch(articleSearch.url(workspace, { query: { q: query.trim() } }), {
                    headers: { Accept: 'application/json' },
                    signal: controller.signal,
                });

                if (response.ok) {
                    const data: { data: SearchResult[]; semantic_search_failed: boolean } = await response.json();
                    setResults(data.data);
                    setSemanticSearchFailed(data.semantic_search_failed);
                }
            } catch (error) {
                if ((error as Error).name !== 'AbortError') {
                    setResults([]);
                    setSemanticSearchFailed(false);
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
                <Command shouldFilter={false}>
                    <CommandInput
                        autoFocus
                        onValueChange={setQuery}
                        placeholder={workspace ? 'Dokumente durchsuchen …' : 'Wähle zuerst einen Workspace aus'}
                        value={query}
                    />
                    {onOpenInModalChange && (
                        <label htmlFor={modalSwitchId} className="flex items-center gap-2 px-3 py-2 text-sm">
                            <Switch id={modalSwitchId} checked={openInModal} onCheckedChange={onOpenInModalChange} />
                            Im Modal öffnen
                        </label>
                    )}
                    <CommandList>
                        {semanticSearchFailed && !isSearching && (
                            <p role="alert" className="px-3 py-2 text-sm text-destructive">
                                Fehler bei der semantischen Suche. Die Stichwortsuche ist weiterhin verfügbar.
                            </p>
                        )}
                        {!workspace ? (
                            <CommandEmpty>Wähle zuerst einen Workspace aus.</CommandEmpty>
                        ) : query.trim().length < 2 ? (
                            <CommandEmpty>Mindestens zwei Zeichen eingeben.</CommandEmpty>
                        ) : isSearching ? (
                            <CommandEmpty>Suche läuft …</CommandEmpty>
                        ) : results.length === 0 ? (
                            <CommandEmpty>Keine Dokumente gefunden.</CommandEmpty>
                        ) : (
                            <CommandGroup heading="Dokumente">
                                {results.map((result) => (
                                    <CommandItem
                                        key={`${result.article_id}-${result.heading_path ?? ''}`}
                                        onSelect={() => {
                                            if (onSelect) onSelect(result);
                                            else
                                                router.visit(articleShow({ workspace, article: result.article_id }), {
                                                    only: articleNavigationProps(
                                                        component,
                                                        pageProps.workspace?.id,
                                                        workspace?.id,
                                                    ),
                                                });
                                            setIsSearchOpen(false);
                                        }}
                                        value={`${result.title} ${result.heading_path ?? ''} ${result.excerpt}`}
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate font-medium">{result.title}</p>
                                            {result.heading_path && (
                                                <p className="truncate text-xs text-muted-foreground">
                                                    {result.heading_path}
                                                </p>
                                            )}
                                            <p className="truncate text-xs text-muted-foreground">{result.excerpt}</p>
                                        </div>
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        )}
                    </CommandList>
                </Command>
            </CommandDialog>
        </>
    );
}
