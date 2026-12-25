import type { Task } from './tasks';
export const taskTabs = ['all', 'today', 'planned', 'completed'] as const;
type TaskTab = 'archive' | (typeof taskTabs)[number];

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
