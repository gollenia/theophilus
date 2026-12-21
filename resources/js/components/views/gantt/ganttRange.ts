export type GanttTask = {
    id: string;
    name: string;
    color?: string;
    start: Date;
    end: Date;
    milestone?: boolean;
    progress?: number;
    dependsOn?: string[];
};

export type GanttSettings = {
    start_property_id?: number;
    end_property_id?: number;
    range_start?: string | null;
    range_end?: string | null;
    visible_months?: number | null;
    initial_position?: 'start' | 'today';
};

const DAY = 86_400_000;

export function ganttRange(
    tasks: readonly GanttTask[],
    settings: GanttSettings,
    today: Date,
    includeToday = true,
): [Date, Date] {
    const dates = tasks.flatMap((task) => [new Date(task.start).getTime(), new Date(task.end ?? task.start).getTime()]);
    if (includeToday || dates.length === 0) dates.push(today.getTime());
    const lo = Math.min(...dates);
    const hi = Math.max(...dates);
    const padding = Math.max(DAY, (hi - lo) * 0.02);
    const start = settings.range_start ? new Date(`${settings.range_start}T00:00:00`).getTime() : lo - padding;
    const end = settings.range_end ? new Date(`${settings.range_end}T23:59:59.999`).getTime() : hi + padding;
    if (start >= end) {
        return settings.range_start ? [new Date(start), new Date(start + DAY)] : [new Date(end - DAY), new Date(end)];
    }
    return [new Date(start), new Date(end)];
}

export function clipGanttTasks(tasks: readonly GanttTask[], range: [Date, Date]): GanttTask[] {
    const [start, end] = range.map((date) => date.getTime());
    return tasks.flatMap((task) => {
        const taskStart = new Date(task.start).getTime();
        const taskEnd = new Date(task.end ?? task.start).getTime();
        if (taskEnd < start || taskStart > end) return [];
        return [{ ...task, start: new Date(Math.max(start, taskStart)), end: new Date(Math.min(end, taskEnd)) }];
    });
}

export function ganttWidth(viewportWidth: number, range: [Date, Date], visibleMonths?: number | null): number {
    if (!visibleMonths) return Math.max(720, viewportWidth);
    const spanDays = (range[1].getTime() - range[0].getTime()) / DAY;
    const plotWidth = Math.max(1, viewportWidth - 210);
    return Math.max(viewportWidth, 210 + (plotWidth * spanDays) / ((visibleMonths * 365.25) / 12));
}
