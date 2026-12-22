import type { GanttTask } from '@/components/views/gantt/ganttRange';
import de from '../../../locales/de/collections.json' with { type: 'json' };
import type { CollectionEntry } from '../table/types';

function parseDate(value: string | null | undefined): Date | null {
    const day = value?.slice(0, 10);
    if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
    const date = new Date(`${day}T00:00:00`);
    if (!Number.isFinite(date.getTime())) return null;
    const [year, month, dayOfMonth] = day.split('-').map(Number);
    if (date.getFullYear() !== year || date.getMonth() + 1 !== month || date.getDate() !== dayOfMonth) return null;
    return date;
}

export function getGanttEntries(
    entries: CollectionEntry[],
    startPropertyId: number,
    endPropertyId: number,
    historicalDate?: (value: string | null) => Date | null,
    historicalLabel?: (value: string | null) => string,
    unnamed = de.unnamed,
): {
    tasks: GanttTask[];
    missing: CollectionEntry[];
} {
    const tasks: GanttTask[] = [];
    const missing: CollectionEntry[] = [];
    for (const entry of entries) {
        const startValue = entry.property_values.find((value) => value.property_id === startPropertyId);
        const endValue = entry.property_values.find((value) => value.property_id === endPropertyId);
        const start = parseDate(startValue?.value_date) ?? historicalDate?.(startValue?.value_text ?? null) ?? null;
        const end = parseDate(endValue?.value_date) ?? historicalDate?.(endValue?.value_text ?? null) ?? null;
        if (!start || !end || end < start) {
            missing.push(entry);
            continue;
        }
        const startLabel = historicalLabel?.(startValue?.value_text ?? null);
        const endLabel = historicalLabel?.(endValue?.value_text ?? null);
        const label =
            startLabel && endLabel && startLabel !== endLabel ? `${startLabel} – ${endLabel}` : startLabel || endLabel;
        tasks.push({
            id: String(entry.id),
            name: `${entry.title || unnamed}${label ? ` (${label})` : ''}`,
            start,
            end,
            milestone: start.getTime() === end.getTime(),
        });
    }
    return { tasks, missing };
}
