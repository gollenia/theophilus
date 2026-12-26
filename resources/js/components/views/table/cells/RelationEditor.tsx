import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { PagePicker } from '@/components/workspace/PagePicker';
import { search as searchArticles } from '@/routes/articles';

export function RelationEditor({
    workspace,
    relations,
    multiple = true,
    onSave,
    onClose,
}: {
    workspace: { slug: string };
    multiple?: boolean;
    relations: import('../types').ArticleRelation[];
    onSave: (ids: number[]) => void;
    onClose: () => void;
}) {
    const { t: tView } = useTranslation('collections');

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
    const [searching, setSearching] = useState(false);
    const [semanticSearchFailed, setSemanticSearchFailed] = useState(false);
    useEffect(() => {
        if (query.trim().length < 2) {
            setResults([]);
            setError(false);
            setSemanticSearchFailed(false);
            setSearching(false);
            return;
        }
        const controller = new AbortController();
        setResults([]);
        setError(false);
        setSearching(true);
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
            } finally {
                if (!controller.signal.aborted) setSearching(false);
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
            <PopoverTrigger render={<Button variant="ghost">{tView('selectPages')}</Button>} />
            <PopoverContent align="start" className="space-y-2">
                {selected.map((item) => (
                    <Button
                        key={item.article_id}
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelected(selected.filter((entry) => entry.article_id !== item.article_id))}
                    >
                        {item.title || tView('untitled')} ×
                    </Button>
                ))}
                {error && <p role="alert">{tView('searchFailed')}</p>}
                {semanticSearchFailed && <p role="alert">{tView('semanticFailed')}</p>}
                <PagePicker
                    mode="add"
                    label={tView('addPages')}
                    query={query}
                    onQueryChange={setQuery}
                    autoFocus
                    options={results
                        .filter((item) => !selected.some((entry) => entry.article_id === item.article_id))
                        .map((item) => ({ value: String(item.article_id), label: item.title || tView('untitled') }))}
                    message={query.trim().length < 2 ? tView('minQuery') : searching ? tView('searching') : undefined}
                    onSelect={(value) => {
                        const item = results.find((result) => result.article_id === Number(value));
                        if (item) setSelected((current) => (multiple ? [...current, item] : [item]));
                    }}
                />
                <Button
                    size="sm"
                    onClick={() => {
                        onSave(selected.map((item) => item.article_id));
                        onClose();
                    }}
                >
                    {tView('save')}
                </Button>
            </PopoverContent>
        </Popover>
    );
}
