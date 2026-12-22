import type { Task } from './tasks';

export const sortLabels = {
    manual: 'manual',
    due: 'due',
    created: 'created',
    title: 'alphabetical',
    completed: 'completedAt',
} as const;
export type TaskSort = keyof typeof sortLabels;
export type TaskView = 'list' | 'kanban';
export type Sorting = Record<TaskView, TaskSort>;
export type Order = { view: TaskView; ids: number[] };

function position(task: Task, view: TaskView) {
    return task[`${view}_position`] ?? task.id;
}

function compareDueDates(a: Task, b: Task) {
    if (!a.due_date || !b.due_date) return Number(!a.due_date) - Number(!b.due_date) || b.id - a.id;
    return (
        a.due_date.localeCompare(b.due_date) ||
        (a.due_time ?? '23:59:59').localeCompare(b.due_time ?? '23:59:59') ||
        b.id - a.id
    );
}

export function compareTasks(view: TaskView, sort: TaskSort, locale = 'de') {
    const collator = sort === 'title' ? new Intl.Collator(locale, { numeric: true, sensitivity: 'base' }) : null;
    return (a: Task, b: Task) => {
        switch (sort) {
            case 'manual':
                return position(a, view) - position(b, view);
            case 'created':
                return (b.created_at ?? '').localeCompare(a.created_at ?? '') || b.id - a.id;
            case 'completed':
                if (!a.completed_at && !b.completed_at) return compareDueDates(a, b);
                return (b.completed_at ?? '').localeCompare(a.completed_at ?? '') || b.id - a.id;
            case 'title':
                return collator?.compare(a.title, b.title) || a.id - b.id;
            case 'due':
                return compareDueDates(a, b);
        }
    };
}

export function moveOrder(view: TaskView, task: Task, target: Task[], index: number): Order | undefined {
    const tasks = target.filter((item) => item.id !== task.id);
    tasks.splice(index, 0, task);
    const sorted = [...tasks].sort(compareTasks(view, 'manual'));
    const ids = tasks.filter((item, i) => item.id !== sorted[i].id).map((item) => item.id);
    return ids.length ? { view, ids } : undefined;
}

export function applyOrder(tasks: Map<number, Task>, order: Order, saved?: Record<number, number>) {
    const items = order.ids.map((id) => tasks.get(id)).filter((task): task is Task => !!task);
    const slots = items.map((item) => position(item, order.view)).sort((a, b) => a - b);
    items.forEach((task, i) => {
        tasks.set(task.id, { ...task, [`${order.view}_position`]: saved?.[task.id] ?? slots[i] });
    });
}
