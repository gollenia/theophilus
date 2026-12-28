import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useConfirmation } from '@/components/ui/confirm-dialog';
import * as tagsApi from '@/routes/task-tags';
import * as api from '@/routes/tasks';
import * as archiveApi from '@/routes/tasks/archive';
import * as files from '@/routes/tasks/attachments';
import * as checklist from '@/routes/tasks/subtasks';
import { blocksCompletion, previewSubtask } from './projectTasks';
import type { TaskCounts } from './taskFilters';
import { applyOrder, type Order, type Sorting, type TaskSort, type TaskView } from './taskSorting';
import { type Attachment, type Change, request, type SubtaskChange, type Tag, type Task, zone } from './tasks';

function serialize(change: Change) {
    const { tags, articles, subtasks, ...fields } = change;
    return {
        ...fields,
        tag_ids: tags?.map((t) => t.id),
        article_ids: articles?.map((a) => a.id),
        subtasks: subtasks?.map(({ id, title, completed }) => ({
            id: typeof id === 'number' ? id : undefined,
            title,
            completed,
        })),
    };
}
type TaskResponse = { data: Task; next?: Task | null; positions?: Record<number, number> };

export function useTasks({
    filter,
    archive,
    enabled = true,
    workspaceId,
    projectId,
}: {
    archive?: { page: number; q: string; tag: string; workspace: string; view: TaskView };
    filter?: 'open' | 'all' | 'projects';
    enabled?: boolean;
    workspaceId?: number;
    projectId?: number;
} = {}) {
    const { t: tPlan } = useTranslation('planning');
    const ask = useConfirmation();

    const [sorting, setSorting] = useState<Sorting>({ list: 'due', kanban: 'due' });
    const [savingSort, setSavingSort] = useState(false);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [tags, setTags] = useState<Tag[]>([]);
    const tagsLoaded = useRef(false);
    const [archiveCounts, setArchiveCounts] = useState<TaskCounts>();
    const [hasMore, setHasMore] = useState(false);
    const [revision, refresh] = useState(0);
    const routeUrl = projectId
        ? api.show.url(projectId)
        : api.index.url({
              query: archive
                  ? {
                        filter: 'archive',
                        view: archive.view,
                        timezone: zone(),
                        page: archive.page,
                        q: archive.q || undefined,
                        tag: archive.tag || undefined,
                        general: archive.workspace === 'general' ? 1 : undefined,
                        workspace_id: Number(archive.workspace) || undefined,
                    }
                  : { workspace_id: workspaceId, filter },
          });
    const loadKey = JSON.stringify([routeUrl, revision]);
    const [loaded, setLoaded] = useState('');
    const loading = loaded !== loadKey;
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
            if (task)
                list.set(
                    id,
                    change.subtask
                        ? { ...task, subtasks: previewSubtask(task.subtasks, change.subtask) }
                        : { ...task, ...change },
                );
        }
        setTasks([...list.values()]);
    }
    useEffect(() => {
        if (!loading || !enabled) return;
        const abort = new AbortController();
        setFailed(false);
        type ListResponse = { data: Task[]; sorting?: Sorting; has_more?: boolean; counts?: TaskCounts };
        const route = { method: 'get', url: routeUrl };
        const load = async (): Promise<ListResponse> => {
            await queue.current;
            if (projectId) {
                const result = await request<{ data: Task }>(route, undefined, abort.signal);
                return { data: [result.data] };
            }
            return request<ListResponse>(route, undefined, abort.signal);
        };
        Promise.all([
            load(),
            filter === undefined && !tagsLoaded.current
                ? request<{ data: Tag[] }>(tagsApi.index(), undefined, abort.signal)
                : null,
        ])
            .then(([list, colors]) => {
                if (abort.signal.aborted) return;
                if (colors) {
                    setTags(colors.data);
                    tagsLoaded.current = true;
                }
                confirmed.current = new Map(list.data.map((t) => [t.id, t]));
                setTasks(list.data);
                if (list.sorting) setSorting(list.sorting);
                setArchiveCounts(list.counts);
                setHasMore(!!list.has_more);
                setLoaded(loadKey);
            })
            .catch(() => {
                if (!abort.signal.aborted) {
                    setFailed(true);
                    setLoaded(loadKey);
                }
            });
        return () => abort.abort();
    }, [routeUrl, loadKey, loading, projectId, enabled, filter]);
    function retry() {
        refresh((n) => n + 1);
        setFailed(false);
    }
    function moveArchive(id: number, archived: boolean) {
        return enqueue(async () => {
            await request(archiveApi.update(id), { archived });
            confirmed.current.delete(id);
            if (archive) retry();
            toast.success(tPlan(archived ? 'taskArchived' : 'archiveRestored'));
        });
    }
    function enqueue(work: () => Promise<void>) {
        setBusy((n) => n + 1);
        const result = queue.current
            .then(work)
            .then(() => true)
            .catch((error) => {
                toast.error(tPlan('changeFailed'), { description: error.message });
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
    async function editSubtask(task: number, change: SubtaskChange) {
        if (change.action === 'add') {
            const response = await request<TaskResponse & { subtask_id: number }>(checklist.store(task), {
                title: change.title,
                status: change.status,
            });
            // Later actions may already reference the optimistic item while creation is in flight.
            for (const patch of pending.current) {
                const item = patch.change.subtask;
                if (patch.id === task && item && item.action !== 'add' && item.id === change.id)
                    item.id = response.subtask_id;
            }
            return response;
        }
        if (typeof change.id !== 'number') throw new Error(tPlan('subtaskFailed'));
        const params = { task, subtask: change.id };
        return change.action === 'delete'
            ? request<TaskResponse>(checklist.destroy(params))
            : request<TaskResponse>(checklist.update.patch(params), change.fields);
    }

    function edit(id: number, change: Change, order?: Order) {
        const task = tasks.find((task) => task.id === id);
        if (task && blocksCompletion(task, change)) {
            toast.error(tPlan('blockedHint'));
            return Promise.resolve(false);
        }
        const patch = { id, change, order };
        pending.current.push(patch);
        render();
        return enqueue(async () => {
            try {
                const { data, next, positions } = change.subtask
                    ? await editSubtask(id, change.subtask)
                    : await request<TaskResponse>(api.update.patch(id), { ...serialize(change), order });
                if (order) applyOrder(confirmed.current, order, positions);
                if (archive && data.status !== 'completed') {
                    confirmed.current.delete(id);
                    retry();
                } else confirmed.current.set(id, data);
                if (next && !projectId && !archive) confirmed.current.set(next.id, next);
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
    async function remove(id: number, done: () => void) {
        if (!(await ask(tPlan('confirmDelete')))) return;
        return enqueue(async () => {
            await request(api.destroy(id));
            confirmed.current.delete(id);
            if (archive) retry();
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
    function attachment(id: number, file: File | number, subtaskId?: number | string) {
        return enqueue(async () => {
            const task = confirmed.current.get(id);
            if (!task) return;
            const target = subtaskId === undefined ? task : task.subtasks.find((item) => item.id === subtaskId);
            if (!target) return;
            if (typeof file === 'number') {
                await request(files.destroy([id, file]));
                target.attachments = (target.attachments ?? []).filter((a) => a.id !== file);
            } else {
                const body = new FormData();
                body.append('file', file);
                if (subtaskId !== undefined) body.append('subtask_id', String(subtaskId));
                const { data } = await request<{ data: Attachment }>(files.store(id), body);
                target.attachments = [...(target.attachments ?? []), data];
            }
        });
    }
    return {
        tasks,
        tags,
        sorting,
        changeSort,
        savingSort,
        hasMore,
        archiveCounts,
        moveArchive,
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
