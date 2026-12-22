import { isToday } from 'date-fns';
import { AudioLines, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useFormatters } from '@/i18n';
import { request } from '@/lib/json-request';
import { index } from '@/routes/ideas';

type Row = { id: string; title: string; preview: string; updated_at: string; has_audio: boolean };
function dateLabel(date: string, region: string) {
    const time = new Date(date);
    return isToday(time)
        ? time.toLocaleTimeString(region, { hour: '2-digit', minute: '2-digit' })
        : time.toLocaleDateString(region, { day: 'numeric', month: 'short' });
}
export function IdeaList({
    refresh,
    selected,
    open,
    busy,
}: {
    refresh: number;
    selected?: string;
    open: (id?: string) => void;
    busy: boolean;
}) {
    const { t: tLib } = useTranslation('library');

    const { region } = useFormatters();
    const [query, setQuery] = useState('');
    const [pagination, setPagination] = useState({ page: 1, refresh });
    const setPage = (page: number) => setPagination({ page, refresh });
    const [rows, setRows] = useState<Row[]>([]);
    const [more, setMore] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        const page = pagination.refresh === refresh ? pagination.page : 1;
        const controller = new AbortController();
        const timer = window.setTimeout(
            async () => {
                setLoading(true);
                setError(false);
                try {
                    const result = await request<{ data: Row[]; more: boolean }>(
                        index({ query: { q: query, page } }),
                        undefined,
                        controller.signal,
                    );
                    if (!controller.signal.aborted) {
                        setRows((prev) =>
                            page === 1
                                ? result.data
                                : [...prev, ...result.data.filter((item) => !prev.some((row) => row.id === item.id))],
                        );
                        setMore(result.more);
                    }
                } catch {
                    if (!controller.signal.aborted) setError(true);
                } finally {
                    if (!controller.signal.aborted) setLoading(false);
                }
            },
            query ? 220 : 0,
        );
        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [query, pagination, refresh]);
    return (
        <aside
            className={
                (selected ? 'hidden md:block ' : '') +
                'min-w-0 border-neutral-300 md:sticky md:top-0 md:h-[calc(100svh-3.5rem)] md:overflow-auto md:border-r dark:border-neutral-700'
            }
        >
            <div className="sticky top-0 z-10 border-b border-neutral-300 bg-background px-4 pb-4 dark:border-neutral-700">
                <div className="flex h-14 items-center justify-between">
                    <h1 className="font-semibold text-lg">{tLib('ideas')}</h1>
                    <Button
                        size="icon-sm"
                        aria-label={tLib('newIdea')}
                        title={tLib('newIdea')}
                        disabled={busy}
                        onClick={() => {
                            setQuery('');
                            setPage(1);
                            open();
                        }}
                    >
                        <Plus />
                    </Button>
                </div>
                <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                    <Input
                        type="search"
                        className="pl-9"
                        placeholder={tLib('ideasHint')}
                        aria-label={tLib('searchIdeas')}
                        maxLength={200}
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setPage(1);
                        }}
                    />
                </div>
            </div>
            {rows.map((item) => (
                <button
                    type="button"
                    disabled={busy}
                    key={item.id}
                    aria-current={selected === item.id ? 'true' : undefined}
                    className="block w-full border-b border-neutral-300 p-4 text-left hover:bg-accent aria-current:bg-neutral-100 dark:border-neutral-700 dark:aria-current:bg-neutral-800"
                    onClick={() => open(item.id)}
                >
                    <span className="flex items-center gap-2">
                        {item.has_audio && (
                            <AudioLines aria-label={tLib('audio')} className="size-4 shrink-0 text-muted-foreground" />
                        )}
                        <span className="flex-1 truncate text-sm font-medium">{item.title}</span>
                        <time className="text-xs text-muted-foreground" dateTime={item.updated_at}>
                            {dateLabel(item.updated_at, region)}
                        </time>
                    </span>
                    {item.preview && item.preview !== item.title && (
                        <span className="mt-1 line-clamp-2 text-sm text-muted-foreground">{item.preview}</span>
                    )}
                </button>
            ))}
            {error ? (
                <Button variant="ghost" onClick={() => setPagination({ ...pagination })}>
                    {tLib('reloadList')}
                </Button>
            ) : loading ? (
                <div className="mx-4 mt-4 h-10 animate-pulse rounded bg-muted" />
            ) : more ? (
                <Button
                    variant="ghost"
                    className="w-full"
                    onClick={() => setPage(pagination.refresh === refresh ? pagination.page + 1 : 2)}
                >
                    {tLib('more')}
                </Button>
            ) : (
                !rows.length && (
                    <p className="p-4 text-sm text-muted-foreground">{query ? tLib('noIdeas') : tLib('firstIdea')}</p>
                )
            )}
        </aside>
    );
}
