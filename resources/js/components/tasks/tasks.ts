import { addDays, addMonths, addWeeks, addYears, format, parseISO } from 'date-fns';
export const statuses = { pending: 'Anstehend', in_progress: 'In Arbeit', completed: 'Erledigt' };
export const intervals = { daily: 'Täglich', weekly: 'Wöchentlich', monthly: 'Monatlich', yearly: 'Jährlich' };
export type { Tag } from '@/components/tags/tags';

import type { Tag } from '@/components/tags/tags';
export type Article = {
    id: number;
    title: string;
    workspace: { name: string; slug: string };
    collection_id: number | null;
};
export type Attachment = { id: number; original_name: string };
export type Subtask = {
    color?: string | null;
    id: number | string;
    title: string;
    completed: boolean;
    status: keyof typeof statuses;
    progress: number;
    start_date?: string | null;
    due_date?: string | null;
    started_at?: string | null;
    completed_at?: string | null;
    estimated_minutes?: number | null;
    article_id?: number | null;
    article?: Article | null;
    dependency_ids?: number[];
    is_blocked?: boolean;
    attachments?: Attachment[];
};
export type SubtaskFields = Partial<
    Pick<
        Subtask,
        | 'color'
        | 'title'
        | 'completed'
        | 'progress'
        | 'status'
        | 'start_date'
        | 'due_date'
        | 'article_id'
        | 'dependency_ids'
        | 'estimated_minutes'
    >
> & { order_ids?: number[] };
export type SubtaskChange =
    | { action: 'add'; id: string; title: string; status?: keyof typeof statuses }
    | { action: 'update'; id: Subtask['id']; fields: SubtaskFields }
    | { action: 'delete'; id: Subtask['id'] };
export type Task = {
    progress?: number;
    created_at?: string;
    completed_at?: string | null;
    list_position?: number | null;
    kanban_position?: number | null;
    id: number;
    title: string;
    description: string | null;
    status: keyof typeof statuses;
    workspace_id: number | null;
    due_date: string | null;
    due_time: string | null;
    timezone: string;
    reminder_minutes: number | null;
    recurrence_interval: keyof typeof intervals | null;
    recurrence_basis: 'completion' | 'schedule' | null;
    recurrence_anchor_date: string | null;
    subtasks: Subtask[];
    tags: Tag[];
    articles: Article[];
    attachments: Attachment[];
};
export type Change = Partial<Omit<Task, 'id' | 'attachments'>> & { subtask?: SubtaskChange };
export const today = () => format(new Date(), 'yyyy-MM-dd');
export const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export function nextDue(task: Task) {
    const interval = task.recurrence_interval;
    if (!interval || !task.due_date || task.recurrence_basis !== 'schedule') return null;
    const base = parseISO(task.recurrence_anchor_date || task.due_date);
    const add = { daily: addDays, weekly: addWeeks, monthly: addMonths, yearly: addYears }[interval];
    const threshold = Math.max(Date.now(), parseISO(`${task.due_date}T${task.due_time || '09:00'}`).getTime());
    const distance = (threshold - base.getTime()) / 86400000;
    let n = Math.max(1, Math.floor(distance / { daily: 1, weekly: 7, monthly: 31, yearly: 366 }[interval]) - 1);
    while (add(base, n).setHours(...clock(task.due_time)) <= threshold) n++;
    return format(add(base, n), 'dd.MM.yyyy');
}
function clock(value: string | null): [number, number] {
    const [h, m] = (value || '09:00').split(':');
    return [Number(h), Number(m)];
}

export { request } from '@/lib/json-request';
