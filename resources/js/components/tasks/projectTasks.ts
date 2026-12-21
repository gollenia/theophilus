import type { GanttTask } from '@/components/views/gantt/ganttRange';
import type { Change, Subtask, SubtaskChange, Task } from './tasks';

export const blockedMessage = 'Schließe zuerst alle offenen Vorgänger ab.';

export function completionLocked(item: Subtask) {
    return !item.completed && !!item.is_blocked;
}

export function projectLocked(task: Task) {
    return task.status !== 'completed' && task.subtasks.some(completionLocked);
}

export function blocksCompletion(task: Task, change: Change) {
    if (change.status === 'completed') return projectLocked(task);
    const update = change.subtask;
    if (update?.action !== 'update') return false;
    const fields = update.fields;
    if (!fields.completed && fields.status !== 'completed' && fields.progress !== 100) return false;
    return task.subtasks.some((item) => item.id === update.id && completionLocked(item));
}

export function previewSubtask(items: Subtask[], change: SubtaskChange): Subtask[] {
    if (change.action === 'delete') return items.filter((item) => item.id !== change.id);
    if (change.action === 'add') {
        const status = change.status ?? 'pending';
        return [
            ...items,
            {
                id: change.id,
                title: change.title,
                status,
                completed: status === 'completed',
                progress: status === 'completed' ? 100 : 0,
            },
        ];
    }
    const { order_ids, ...fields } = change.fields;
    const updated = items.map((item): Subtask => {
        if (item.id !== change.id) return item;
        const requested =
            fields.status ?? (fields.completed === undefined ? undefined : fields.completed ? 'completed' : 'pending');
        const progress =
            fields.progress ??
            (requested === 'completed'
                ? 100
                : requested === 'pending' || (requested === 'in_progress' && item.completed)
                  ? 0
                  : item.progress);
        const status =
            requested ??
            (progress === 100
                ? 'completed'
                : progress > 0 || item.status === 'in_progress'
                  ? 'in_progress'
                  : 'pending');
        return { ...item, ...fields, status, progress, completed: status === 'completed' };
    });
    if (order_ids) updated.sort((a, b) => order_ids.indexOf(Number(a.id)) - order_ids.indexOf(Number(b.id)));
    const open = new Set(updated.filter((item) => !item.completed).map((item) => item.id));
    return updated.map((item) =>
        item.dependency_ids ? { ...item, is_blocked: item.dependency_ids.some((id) => open.has(id)) } : item,
    );
}

export function projectOrder(items: Subtask[], item: Subtask, target: Subtask[], index: number) {
    // Reuse the target column's slots so unrelated cards keep their order in the list.
    const column = new Set([...target, item].map((t) => t.id));
    const ordered = target.filter((t) => t.id !== item.id);
    ordered.splice(index, 0, item);
    let cursor = 0;
    return items.map((t) => Number(column.has(t.id) ? ordered[cursor++].id : t.id));
}

export function projectSchedule(items: Subtask[]) {
    const tasks: GanttTask[] = [];
    const missing: Subtask[] = [];
    const planned = new Set(items.filter((t) => t.start_date && t.due_date).map((t) => t.id));
    for (const item of items) {
        if (!item.start_date || !item.due_date) {
            missing.push(item);
            continue;
        }
        tasks.push({
            id: String(item.id),
            name: item.title,
            color: item.color ? `var(--color-${item.color}-500)` : undefined,
            start: new Date(`${item.start_date}T00:00:00`),
            end: new Date(`${item.due_date}T23:59:59.999`),
            progress: item.progress / 100,
            dependsOn: item.dependency_ids?.filter((id) => planned.has(id)).map(String),
        });
    }
    return { tasks, missing };
}

export function displayDay(value?: string | null) {
    return value
        ? new Date(`${value}T12:00:00`).toLocaleDateString('de-AT', { day: 'numeric', month: 'short', year: '2-digit' })
        : '–';
}
