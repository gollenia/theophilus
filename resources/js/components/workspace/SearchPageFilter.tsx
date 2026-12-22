import { ChevronDown, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { index as globalSearch } from '@/routes/global-search';
import { PageSearch } from './PageSearch';
import type { SearchFilters, SearchResult } from './searchTypes';

export function SearchPageFilter({
    filters,
    onChange,
}: {
    filters: SearchFilters;
    onChange: (filters: SearchFilters) => void;
}) {
    const { t } = useTranslation(['workspace', 'navigation']);
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [error, setError] = useState(false);

    useEffect(() => {
        if (!open || query.trim().length < 2) {
            setResults([]);
            setError(false);
            return;
        }
        setResults([]);
        const controller = new AbortController();
        const timer = window.setTimeout(async () => {
            try {
                const response = await fetch(
                    globalSearch.url({
                        query: {
                            q: query.trim(),
                            title_only: '1',
                            ...(filters.workspace === 'all' ? {} : { workspace_id: filters.workspace }),
                        },
                    }),
                    { signal: controller.signal, headers: { Accept: 'application/json' } },
                );
                if (!response.ok) throw new Error();
                const data: { data: SearchResult[] } = await response.json();
                setResults(data.data);
                setError(false);
            } catch {
                if (!controller.signal.aborted) {
                    setResults([]);
                    setError(true);
                }
            }
        }, 200);
        return () => {
            controller.abort();
            window.clearTimeout(timer);
        };
    }, [open, query, filters.workspace]);

    return (
        <div className="flex items-center">
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger
                    render={<Button type="button" variant="outline" size="sm" className="max-w-48 truncate" />}
                >
                    <span className="truncate">{filters.parent?.title || t('search.inPage')}</span>
                    <ChevronDown />
                </PopoverTrigger>
                <PopoverContent align="start" className="w-72 p-0">
                    <PageSearch
                        remote
                        autoFocus
                        query={query}
                        onQueryChange={setQuery}
                        label={t('search.page')}
                        placeholder={t('search.pagePlaceholder')}
                        message={error ? t('search.failed') : query.trim().length < 2 ? t('search.minimum') : undefined}
                        options={results.map((result) => ({
                            value: String(result.article_id),
                            label: result.title || t('navigation:unnamed'),
                            detail: result.workspace_name ?? undefined,
                        }))}
                        onSelect={(value) => {
                            const result = results.find((item) => String(item.article_id) === value);
                            if (result)
                                onChange({
                                    ...filters,
                                    parent: { id: result.article_id, title: result.title || t('navigation:unnamed') },
                                });
                            setOpen(false);
                        }}
                    />
                </PopoverContent>
            </Popover>
            {filters.parent && (
                <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={t('search.clearPage')}
                    onClick={() => onChange({ ...filters, parent: null })}
                >
                    <X />
                </Button>
            )}
        </div>
    );
}
