import {
    addDays,
    addMonths,
    differenceInCalendarDays,
    format,
    isSameDay,
    isSameMonth,
    startOfDay,
    subDays,
    subMilliseconds,
} from 'date-fns';
import { de } from 'date-fns/locale/de';
import { deAT } from 'date-fns/locale/de-AT';
import type { GanttDateRange, GanttEvent } from '@/components/reui/gantt/gantt-types';
import type { GanttTask } from './ganttRange';

// The application stores inclusive calendar dates, ReUI uses half-open ranges.
export function scheduleDates(start: Date, end: Date) {
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start >= end) return null;
    return { start_date: format(start, 'yyyy-MM-dd'), due_date: format(subDays(end, 1), 'yyyy-MM-dd') };
}

export function scheduleEvent(task: GanttTask, editable: boolean): GanttEvent {
    const start = startOfDay(task.start);
    return {
        id: task.id,
        resourceId: task.id,
        title: task.name,
        color: task.color,
        start,
        end: task.milestone ? start : addDays(startOfDay(task.end), 1),
        allDay: true,
        readOnly: !editable,
        progress: task.progress === undefined ? undefined : Math.round(task.progress * 100),
        dependencies: task.dependsOn,
    };
}

export function scheduleWindow(bounds: [Date, Date], months?: number | null) {
    const start = startOfDay(bounds[0]);
    const end = addDays(startOfDay(bounds[1]), 1);
    const minimum = months ? addMonths(start, months) : end;
    return { start, end: new Date(Math.max(end.getTime(), minimum.getTime())) };
}

export function scheduleScale(range: { start: Date; end: Date }, width: number) {
    const days = differenceInCalendarDays(range.end, range.start);
    if (days > 1100 || width / days < 5) return 'year';
    return width / days < 21 ? 'quarter' : 'month';
}

export function weekLabel({ start, end }: GanttDateRange, region = 'de-DE') {
    const last = subMilliseconds(end, 1);
    if (!region.startsWith('de')) {
        const dates = new Intl.DateTimeFormat(region, { month: 'short', day: 'numeric' });
        return dates.formatRange(start, last);
    }
    const locale = region === 'de-AT' ? deAT : de;
    const lastLabel = format(last, 'd. MMM', { locale });
    if (isSameDay(start, last)) return lastLabel;
    const firstLabel = format(start, isSameMonth(start, last) ? 'd.' : 'd. MMM', { locale });
    return [firstLabel, lastLabel].join('–');
}
