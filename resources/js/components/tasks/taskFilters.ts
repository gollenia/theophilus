import type { Task } from './tasks';
export const taskTabs = ['all', 'today', 'planned', 'completed'] as const;
type TaskTab = 'archive' | (typeof taskTabs)[number];

export type TaskCounts = Record<(typeof taskTabs)[number], number> & { archive?: number };

// Preserve bookmarks created before task tabs had language-independent IDs.
const legacyTabs = new Map<string, TaskTab>([
    ['Alle', 'all'],
    ['Heute', 'today'],
    ['Geplant', 'planned'],
    ['Erledigt', 'completed'],
]);
export function parseTaskTab(value: string | null): TaskTab {
    if (value === 'archive') return value;
    return taskTabs.find((tab) => tab === value) ?? legacyTabs.get(value ?? '') ?? 'all';
}
export const defaults = { view: 'list', tab: 'all' as TaskTab, workspace: '', status: '', tag: '' };
export function matches(t: Task, f: typeof defaults, day: string) {
    return (
        (f.tab === 'completed' || f.tab === 'archive'
            ? t.status === 'completed'
            : t.status !== 'completed' ||
              (f.view === 'kanban' && (!t.completed_at || Date.parse(t.completed_at) > Date.now() - 7 * 86400000))) &&
        (f.tab !== 'today' || (!!t.due_date && t.due_date <= day)) &&
        (f.tab !== 'planned' || !!t.due_date) &&
        (!f.workspace || String(t.workspace_id ?? 'general') === f.workspace) &&
        (!f.tag || t.tags.some((tag) => String(tag.id) === f.tag)) &&
        (!f.status || t.status === f.status)
    );
}

export function taskResults(tasks: Task[], filters: typeof defaults, day: string, term: string) {
    const counts: TaskCounts = { all: 0, today: 0, planned: 0, completed: 0 };
    const visible: Task[] = [];
    const tabs = taskTabs.map((tab) => ({ ...filters, tab, status: tab === filters.tab ? filters.status : '' }));
    for (const task of tasks) {
        if (
            term &&
            ![
                task.title,
                task.description,
                ...task.subtasks.map((s) => s.title),
                ...task.tags.map((tag) => tag.name),
            ].some((value) => value?.toLowerCase().includes(term))
        )
            continue;
        for (const target of tabs) {
            if (!matches(task, target, day)) continue;
            counts[target.tab]++;
            if (target.tab === filters.tab) visible.push(task);
        }
    }
    return { visible, counts };
}
