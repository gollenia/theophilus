import { Link } from '@inertiajs/react';
import { Link2, Paperclip, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { InspectorSection } from '@/components/ui/inspector-section';
import { PagePicker } from '@/components/workspace/PagePicker';
import { show } from '@/routes/articles';
import { search } from '@/routes/tasks';
import * as files from '@/routes/tasks/attachments';
import { type Article, request, type Subtask, type Task } from './tasks';
import type { TaskStore } from './useTasks';
export function TaskLinks({
    task,
    store,
    set,
    subtask,
}: {
    task: Task;
    subtask?: Subtask;
    store: TaskStore;
    set: (articles: Article[]) => void;
}) {
    const articles = subtask ? (subtask.article ? [subtask.article] : []) : task.articles;
    const attachments = subtask ? (subtask.attachments ?? []) : task.attachments;
    const [query, change] = useState('');
    const [results, update] = useState<Article[]>([]);
    const [message, hint] = useState('Suchbegriff eingeben');
    useEffect(() => {
        const abort = new AbortController();
        if (!query.trim()) {
            hint('Suchbegriff eingeben');
            return;
        }
        hint('Suche …');
        const timer = setTimeout(
            () =>
                request<{ data: Article[] }>(search({ query: { q: query.trim() } }), undefined, abort.signal)
                    .then(({ data }) => {
                        update(data);
                        hint('');
                    })
                    .catch(() => {
                        if (!abort.signal.aborted) hint('Suche fehlgeschlagen');
                    }),
            250,
        );
        return () => {
            clearTimeout(timer);
            abort.abort();
        };
    }, [query]);
    function upload(list: FileList | null) {
        for (const file of Array.from(list ?? [])) store.attachment(task.id, file, subtask?.id);
    }
    return (
        <>
            <InspectorSection title={subtask ? 'Verknüpfte Seite' : 'Verknüpfte Seiten'} icon={<Link2 />}>
                <div className="grid min-w-0 gap-2">
                    {articles.map((a) => (
                        <div key={a.id} className="flex justify-between gap-2">
                            <Link className="truncate hover:underline" href={show([a.workspace.slug, a.id])}>
                                {a.title || 'Ohne Titel'}
                            </Link>
                            <button
                                type="button"
                                aria-label="Verknüpfung entfernen"
                                onClick={() => set(articles.filter((x) => x.id !== a.id))}
                            >
                                <X size={15} />
                            </button>
                        </div>
                    ))}
                    {(!subtask || !articles.length) && (
                        <PagePicker
                            mode="add"
                            label="Seite oder Collection-Eintrag suchen"
                            query={query}
                            onQueryChange={change}
                            maxLength={100}
                            message={message}
                            options={results
                                .filter((a) => !articles.some((x) => x.id === a.id))
                                .map((a) => ({
                                    value: String(a.id),
                                    label: a.title,
                                    detail: a.workspace.name + (a.collection_id ? ' · Collection' : ''),
                                }))}
                            onSelect={(value) => {
                                const a = results.find((a) => String(a.id) === value);
                                if (a) set([...articles, a]);
                            }}
                        />
                    )}
                </div>
            </InspectorSection>
            <InspectorSection title="Anhänge" icon={<Paperclip />}>
                <div className="grid min-w-0 gap-2">
                    {attachments.map((a) => (
                        <div className="flex justify-between gap-2" key={a.id}>
                            <a className="truncate hover:underline" href={files.show.url([task.id, a.id])}>
                                {a.original_name}
                            </a>
                            <button
                                type="button"
                                aria-label="Anhang entfernen"
                                onClick={() => store.attachment(task.id, a.id, subtask?.id)}
                            >
                                <X size={15} />
                            </button>
                        </div>
                    ))}
                    <label
                        className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed p-4 text-muted-foreground hover:bg-muted focus-within:ring"
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                            e.preventDefault();
                            upload(e.dataTransfer.files);
                        }}
                    >
                        <Paperclip size={15} />
                        Dateien auswählen oder ablegen
                        <input
                            type="file"
                            multiple
                            className="sr-only"
                            onChange={(e) => {
                                upload(e.target.files);
                                e.target.value = '';
                            }}
                        />
                    </label>
                </div>
            </InspectorSection>
        </>
    );
}
