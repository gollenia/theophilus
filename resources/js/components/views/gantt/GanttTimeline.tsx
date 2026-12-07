import { useEffect, useMemo, useRef, useState } from 'react';
import {
    GanttChart,
    type GanttTask,
    GanttTasks,
    GanttToday,
    GanttXAxis,
    GanttYAxis,
} from '@/components/ui/charts/gantt';
import { clipGanttTasks, type GanttSettings, ganttRange, ganttWidth } from './ganttRange';

function formatYear(date: Date): string {
    const year = date.getFullYear();
    return `${year <= 0 ? 1 - year : year} ${year <= 0 ? 'v. Chr.' : 'n. Chr.'}`;
}

export function GanttTimeline({
    tasks,
    settings,
    historical = false,
}: {
    tasks: GanttTask[];
    settings: GanttSettings;
    historical?: boolean;
}) {
    const container = useRef<HTMLDivElement>(null);
    const [viewportWidth, setViewportWidth] = useState(720);
    const today = useMemo(() => new Date(), []);
    const { range_start, range_end } = settings;
    const range = useMemo(
        () => ganttRange(tasks, { range_start, range_end }, today, !historical),
        [tasks, range_start, range_end, today, historical],
    );
    const visibleTasks = useMemo(() => clipGanttTasks(tasks, range), [tasks, range]);
    const width = Math.min(100_000, ganttWidth(viewportWidth, range, settings.visible_months));
    useEffect(() => {
        const node = container.current;
        if (!node) return;
        const observer = new ResizeObserver(() => setViewportWidth(node.clientWidth));
        observer.observe(node);
        setViewportWidth(node.clientWidth);
        return () => observer.disconnect();
    }, []);
    useEffect(() => {
        const node = container.current;
        if (!node) return;
        const position = today.getTime();
        if (settings.initial_position === 'today' && position >= range[0].getTime() && position <= range[1].getTime()) {
            const ratio = (position - range[0].getTime()) / (range[1].getTime() - range[0].getTime());
            node.scrollLeft = 180 + ratio * (width - 210) - node.clientWidth / 2;
        } else {
            node.scrollLeft = 0;
        }
    }, [range, settings.initial_position, width, today]);
    return (
        <div ref={container} className="w-full overflow-x-auto">
            <div style={{ width }}>
                <GanttChart
                    data={visibleTasks}
                    timeRange={range}
                    formatDate={historical ? formatYear : undefined}
                    ariaLabel="Gantt-Diagramm der Collection"
                    animate={false}
                >
                    <GanttTasks showProgress={false} />
                    <GanttXAxis
                        formatValue={(date) =>
                            historical
                                ? formatYear(date)
                                : new Intl.DateTimeFormat('de-DE', {
                                      day: 'numeric',
                                      month: 'short',
                                      year: '2-digit',
                                  }).format(date)
                        }
                    />
                    <GanttYAxis />
                    {today >= range[0] && today <= range[1] && <GanttToday date={today} label="Heute" />}
                </GanttChart>
            </div>
        </div>
    );
}
