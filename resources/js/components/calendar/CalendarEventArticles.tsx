import { Link } from '@inertiajs/react';
import { FileText, Link2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { csrfHeaders } from '@/components/views/table/propertyValueApi';
import { PagePicker } from '@/components/workspace/PagePicker';
import { show as showArticle } from '@/routes/articles';
import { articleSearch } from '@/routes/google-calendar';
import { destroy, index, store } from '@/routes/google-calendar/article-links';

type Article = { id: number; title: string; workspace: { name: string; slug: string }; collection: string | null };

export function CalendarEventArticles({ calendarId, eventId }: { calendarId: string; eventId: string }) {
    const [articles, setArticles] = useState<Article[]>([]);
    const [results, setResults] = useState<Article[]>([]);
    const [query, setQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [searching, setSearching] = useState(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        fetch(index.url({ query: { calendar_id: calendarId, event_id: eventId } }), {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((data: { articles: Article[] }) => setArticles(data.articles))
            .catch(() => {
                if (!controller.signal.aborted) setError('Verknüpfungen konnten nicht geladen werden.');
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [calendarId, eventId]);

    useEffect(() => {
        const text = query.trim();
        if (text.length < 2) {
            setResults([]);
            setSearching(false);
            return;
        }
        const controller = new AbortController();
        setResults([]);
        setSearching(true);
        const timeout = window.setTimeout(async () => {
            try {
                const response = await fetch(articleSearch.url({ query: { q: text } }), {
                    headers: { Accept: 'application/json' },
                    signal: controller.signal,
                });
                if (!response.ok) throw new Error();
                const data: { articles: Article[] } = await response.json();
                setResults(data.articles);
                setError('');
            } catch {
                if (!controller.signal.aborted) setError('Die Suche ist fehlgeschlagen.');
            } finally {
                if (!controller.signal.aborted) setSearching(false);
            }
        }, 200);
        return () => {
            controller.abort();
            window.clearTimeout(timeout);
        };
    }, [query]);

    async function changeLink(article: Article, add: boolean) {
        if (pending) return;
        setPending(true);
        setError('');
        try {
            const response = await fetch(add ? store.url() : destroy.url(), {
                method: add ? 'POST' : 'DELETE',
                headers: csrfHeaders(),
                body: JSON.stringify({ calendar_id: calendarId, event_id: eventId, article_id: article.id }),
            });
            if (!response.ok) throw new Error();
            setArticles((current) => (add ? [...current, article] : current.filter((item) => item.id !== article.id)));
            if (add) {
                setQuery('');
                setResults([]);
            }
        } catch {
            setError('Die Verknüpfung konnte nicht gespeichert werden.');
        } finally {
            setPending(false);
        }
    }

    return (
        <section
            className="space-y-3 border-t border-neutral-300 pt-4 dark:border-neutral-700"
            aria-label="Verknüpfte Seiten"
        >
            <h3 className="flex items-center gap-2 text-sm font-medium">
                <Link2 className="size-4" />
                Verknüpfte Seiten
            </h3>
            {loading ? (
                <p className="text-sm text-muted-foreground">Verknüpfungen werden geladen …</p>
            ) : articles.length ? (
                <ul className="space-y-1">
                    {articles.map((article) => (
                        <li key={article.id} className="flex items-center gap-2 rounded-md hover:bg-accent/50">
                            <Link
                                href={showArticle.url({ workspace: article.workspace.slug, article: article.id })}
                                className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-sm hover:underline"
                            >
                                <FileText className="size-4 shrink-0 text-muted-foreground" />
                                <span className="min-w-0">
                                    <span className="block truncate">{article.title || 'Unbenannt'}</span>
                                    <span className="block truncate text-xs text-muted-foreground">
                                        {[article.workspace.name, article.collection].filter(Boolean).join(' · ')}
                                    </span>
                                </span>
                            </Link>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Verknüpfung zu ${article.title || 'Unbenannt'} entfernen`}
                                disabled={pending}
                                onClick={() => void changeLink(article, false)}
                            >
                                <X />
                            </Button>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="text-sm text-muted-foreground">Noch keine Seiten verknüpft.</p>
            )}
            <PagePicker
                mode="add"
                query={query}
                onQueryChange={setQuery}
                disabled={loading || pending}
                maxLength={100}
                label="Dokumente und Sammlungseinträge suchen"
                placeholder="Dokumente und Einträge suchen …"
                message={
                    query.trim().length < 2
                        ? 'Mindestens zwei Zeichen eingeben.'
                        : searching
                          ? 'Suche läuft …'
                          : undefined
                }
                options={results
                    .filter((item) => !articles.some((linked) => linked.id === item.id))
                    .map((article) => ({
                        value: String(article.id),
                        label: article.title || 'Unbenannt',
                        detail: [article.workspace.name, article.collection].filter(Boolean).join(' · '),
                    }))}
                onSelect={(value) => {
                    const article = results.find((item) => item.id === Number(value));
                    if (article) void changeLink(article, true);
                }}
            />
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
        </section>
    );
}
