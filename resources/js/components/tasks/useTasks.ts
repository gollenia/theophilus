import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import * as tagsApi from '@/routes/task-tags';
import * as api from '@/routes/tasks';
import * as files from '@/routes/tasks/attachments';
import { applyOrder, type Order, type Sorting, type TaskSort, type TaskView } from './taskSorting';
import { type Attachment, type Change, request, type Tag, type Task, zone } from './tasks';

function serialize(change: Change) {
    const { tags, articles, subtasks, ...fields } = change;
    return {
        ...fields,
        tag_ids: tags?.map((t) => t.id),
        article_ids: articles?.map((a) => a.id),
        subtasks: subtasks?.map(({ title, completed }) => ({ title, completed })),
    };
}
export function useTasks({ filter, workspaceId }: { filter?: 'open' | 'all'; workspaceId?: number } = {}) {
    const [sorting, setSorting] = useState<Sorting>({ list: 'due', kanban: 'due' });
    const [savingSort, setSavingSort] = useState(false);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [tags, setTags] = useState<Tag[]>([]);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState(0);
    const confirmed = useRef(new Map<number, Task>());
    const pending = useRef<{ id: number; change: Change; order?: Order }[]>([]);
    const queue = useRef(Promise.resolve());
    function render() {
        const list = new Map(confirmed.current);
        for (const { id, change, order } of pending.current) {
            if (order) applyOrder(list, order);
            const task = list.get(id);
            if (task) list.set(id, { ...task, ...change });
        }
        setTasks([...list.values()]);
    }
    useEffect(() => {
        if (!loading) return;
        const abort = new AbortController();
        const route = api.index({ query: { workspace_id: workspaceId, filter } });
        Promise.all([
            request<{ data: Task[]; sorting: Sorting }>(route, undefined, abort.signal),
            filter === undefined ? request<{ data: Tag[] }>(tagsApi.index(), undefined, abort.signal) : { data: [] },
        ])
            .then(([list, colors]) => {
                if (abort.signal.aborted) return;
                confirmed.current = new Map(list.data.map((t) => [t.id, t]));
                setTasks(list.data);
                setSorting(list.sorting);
                setTags(colors.data);
                setLoading(false);
            })
            .catch(() => {
                if (!abort.signal.aborted) {
                    setFailed(true);
                    setLoading(false);
                }
            });
        return () => abort.abort();
    }, [workspaceId, filter, loading]);
    function retry() {
        setLoading(true);
        setFailed(false);
    }
    function enqueue(work: () => Promise<void>) {
        setBusy((n) => n + 1);
        const result = queue.current
            .then(work)
            .then(() => true)
            .catch((error) => {
                toast.error('Änderung nicht gespeichert', { description: error.message });
                return false;
            })
            .finally(() => {
                render();
                setBusy((n) => n - 1);
            });
        queue.current = result.then(() => {});
        return result;
    }
    async function changeSort(view: TaskView, sort: TaskSort) {
        if (savingSort) return;
        setSavingSort(true);
        setSorting({ ...sorting, [view]: sort });
        const ok = await enqueue(async () => {
            await request(api.sorting(), { view, sort });
        });
        if (!ok) setSorting(sorting);
        setSavingSort(false);
    }
    function edit(id: number, change: Change, order?: Order) {
        const patch = { id, change, order };
        pending.current.push(patch);
        render();
        return enqueue(async () => {
            try {
                const { data, next, positions } = await request<{
                    data: Task;
                    next?: Task;
                    positions: Record<number, number>;
                }>(api.update.patch(id), { ...serialize(change), order });
                if (order) applyOrder(confirmed.current, order, positions);
                confirmed.current.set(id, data);
                if (next) confirmed.current.set(next.id, next);
            } finally {
                pending.current = pending.current.filter((item) => item !== patch);
            }
        });
    }
    function create(fields: Change, onCreated: (id: number) => void) {
        return enqueue(async () => {
            const { data } = await request<{ data: Task }>(api.store(), { timezone: zone(), ...serialize(fields) });
            confirmed.current.set(data.id, data);
            onCreated(data.id);
        });
    }
    function remove(id: number, done: () => void) {
        if (!window.confirm('Aufgabe einschließlich Unteraufgaben löschen?')) return;
        return enqueue(async () => {
            await request(api.destroy(id));
            confirmed.current.delete(id);
            done();
        });
    }
    function tag(input: Omit<Tag, 'id'> | null, id?: number, onCreate?: (tag: Tag) => void) {
        return enqueue(async () => {
            let saved: Tag | undefined;
            if (input) {
                saved = (await request<{ data: Tag }>(id ? tagsApi.update(id) : tagsApi.store(), input)).data;
            } else if (id) await request(tagsApi.destroy(id));
            const updated = saved;
            if (!id && saved) onCreate?.(saved);
            setTags((current) =>
                [...current.filter((t) => t.id !== id), ...(updated ? [updated] : [])].sort((a, b) =>
                    a.name.localeCompare(b.name),
                ),
            );
            if (id)
                for (const task of confirmed.current.values())
                    task.tags = task.tags.flatMap((t) => (t.id !== id ? [t] : updated ? [updated] : []));
        });
    }
    function attachment(id: number, file: File | number) {
        return enqueue(async () => {
            const task = confirmed.current.get(id);
            if (!task) return;
            if (typeof file === 'number') {
                await request(files.destroy([id, file]));
                task.attachments = task.attachments.filter((a) => a.id !== file);
            } else {
                const body = new FormData();
                body.append('file', file);
                const { data } = await request<{ data: Attachment }>(files.store(id), body);
                task.attachments = [...task.attachments, data];
            }
        });
    }
    return {
        tasks,
        tags,
        sorting,
        changeSort,
        savingSort,
        loading,
        failed,
        retry,
        busy,
        create,
        edit,
        remove,
        tag,
        attachment,
    };
}
export type TaskStore = ReturnType<typeof useTasks>;
