import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { search as searchArticles } from '@/routes/articles';

export function RelationEditor({
    workspace,
    relations,
    onSave,
    onClose,
}: {
    workspace: { slug: string };
    relations: import('../types').ArticleRelation[];
    onSave: (ids: number[]) => void;
    onClose: () => void;
}) {
    const [selected, setSelected] = useState(
        relations.flatMap((relation) =>
            relation.target_article
                ? [{ article_id: relation.target_article_id, title: relation.target_article.title }]
                : [],
        ),
    );
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<{ article_id: number; title: string }[]>([]);
    const [error, setError] = useState(false);
    const [semanticSearchFailed, setSemanticSearchFailed] = useState(false);
    useEffect(() => {
        if (query.trim().length < 2) {
            setResults([]);
            setSemanticSearchFailed(false);
            return;
        }
        const controller = new AbortController();
        const timer = window.setTimeout(async () => {
            try {
                const response = await fetch(searchArticles.url(workspace, { query: { q: query.trim() } }), {
                    headers: { Accept: 'application/json' },
                    signal: controller.signal,
                });
                if (!response.ok) throw new Error();
                const data = await response.json();
                setSemanticSearchFailed(data.semantic_search_failed);
                setResults(
                    data.data.filter(
                        (item: { article_id: number }, index: number, all: { article_id: number }[]) =>
                            all.findIndex((other) => other.article_id === item.article_id) === index,
                    ),
                );
                setError(false);
            } catch {
                if (!controller.signal.aborted) setError(true);
            }
        }, 200);
        return () => {
            controller.abort();
            window.clearTimeout(timer);
        };
    }, [query, workspace]);
    return (
        <Popover
            defaultOpen
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <PopoverTrigger render={<Button variant="ghost">Seiten auswählen</Button>} />
            <PopoverContent align="start" className="space-y-2">
                <Input
                    autoFocus
                    placeholder="Seiten suchen …"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                />
                {selected.map((item) => (
                    <Button
                        key={item.article_id}
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelected(selected.filter((entry) => entry.article_id !== item.article_id))}
                    >
                        {item.title || 'Ohne Titel'} ×
                    </Button>
                ))}
                {error && <p role="alert">Suche fehlgeschlagen.</p>}
                {semanticSearchFailed && (
                    <p role="alert">Fehler bei der semantischen Suche. Die Stichwortsuche ist weiterhin verfügbar.</p>
                )}
                <div className="max-h-48 overflow-auto">
                    {results
                        .filter((item) => !selected.some((entry) => entry.article_id === item.article_id))
                        .map((item) => (
                            <Button
                                className="w-full justify-start"
                                variant="ghost"
                                key={item.article_id}
                                onClick={() => setSelected([...selected, item])}
                            >
                                {item.title || 'Ohne Titel'}
                            </Button>
                        ))}
                </div>
                <Button
                    size="sm"
                    onClick={() => {
                        onSave(selected.map((item) => item.article_id));
                        onClose();
                    }}
                >
                    Speichern
                </Button>
            </PopoverContent>
        </Popover>
    );
}
