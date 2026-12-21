import { de } from 'date-fns/locale/de';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Gantt } from '@/components/reui/gantt/gantt';
import type { GanttI18nOverrides } from '@/components/reui/gantt/gantt-i18n';
import { GanttView } from '@/components/reui/gantt/gantt-view';
import { clipGanttTasks, type GanttSettings, type GanttTask, ganttRange, ganttWidth } from './ganttRange';
import { scheduleDates, scheduleEvent, scheduleScale, scheduleWindow, weekLabel } from './ganttSchedule';

function dateLabel(date: Date) {
    const year = date.getFullYear();
    if (year <= 0) return [1 - year, 'v. Chr.'].join(' ');
    return date.toLocaleDateString('de-AT', { day: 'numeric', month: 'short', year: 'numeric' });
}

const translations: GanttI18nOverrides = {
    functions: {
        formatDayRange: weekLabel,
        formatEventTime: (start, end) => {
            const first = dateLabel(start);
            const last = dateLabel(new Date(Math.max(start.getTime(), end.getTime() - 1)));
            return first === last ? first : [first, last].join(' – ');
        },
    },
    labels: {
        today: 'Heute',
        resources: 'Aufgaben',
        week: (n) => `KW ${n}`,
        resizePanel: 'Spaltenbreite ändern',
        progress: (n) => `${n} % erledigt`,
        durationDays: (n) => (n === 1 ? '1 Tag' : `${n} Tage`),
        jumpToBar: (title) => `Zu ${title} springen`,
        milestone: 'Meilenstein',
        continues: 'Fortsetzung',
        allDay: 'Ganztägig',
    },
};

type TimelineProps = {
    tasks: GanttTask[];
    settings: GanttSettings;
    historical?: boolean;
    project?: boolean;
    onOpenTask?: (id: string) => void;
    onSchedule?: (id: string, dates: { start_date: string; due_date: string }) => void;
};

export function GanttTimeline({
    tasks,
    settings,
    historical = false,
    project = false,
    onOpenTask,
    onSchedule,
}: TimelineProps) {
    const container = useRef<HTMLDivElement>(null);
    const [viewport, setViewport] = useState({ width: 900, rem: 16 });
    useEffect(() => {
        const node = container.current;
        if (!node) return;
        const observer = new ResizeObserver(() =>
            setViewport({
                width: node.clientWidth,
                rem: parseFloat(getComputedStyle(document.documentElement).fontSize),
            }),
        );
        observer.observe(node);
        return () => observer.disconnect();
    }, []);
    const today = useMemo(() => new Date(), []);
    const editable = project && !!onSchedule;
    const { range_start, range_end, visible_months, initial_position } = settings;
    const { events, resources, range } = useMemo(() => {
        const bounds = ganttRange(tasks, { range_start, range_end }, today, !historical && !project);
        if (editable) {
            bounds[0].setDate(bounds[0].getDate() - 5);
            bounds[1].setDate(bounds[1].getDate() + 5);
        }
        const visible = clipGanttTasks(tasks, bounds);
        return {
            events: visible.map((t) => scheduleEvent(t, editable)),
            resources: visible.map((t) => ({ id: t.id, title: t.name })),
            range: scheduleWindow(bounds, project ? visible_months : null),
        };
    }, [tasks, range_start, range_end, today, historical, project, visible_months, editable]);
    const treeWidth = Math.min(210, Math.round(viewport.width * 0.4));
    const width = Math.min(
        100000,
        ganttWidth(viewport.width - treeWidth + 210, [range.start, range.end], visible_months) - 210,
    );
    const scale = scheduleScale(range, width);
    const center = initial_position === 'today' && today >= range.start && today < range.end ? today : range.start;
    return (
        <div ref={container} className="w-full min-w-0">
            <Gantt
                aria-label={project ? 'Gantt-Diagramm des Projekts' : 'Gantt-Diagramm der Sammlung'}
                className="overflow-hidden rounded-lg border border-neutral-300 dark:border-neutral-700"
                style={{ height: `min(65vh, calc(5.25rem + ${Math.max(1, events.length) * 2.5}rem))` }}
                locale={de}
                i18n={
                    project
                        ? translations
                        : { ...translations, labels: { ...translations.labels, resources: 'Einträge' } }
                }
                events={events}
                resources={resources}
                scale={scale}
                date={range.start}
                fixedRange={range}
                initialCenter={center}
                treePanel={{ width: treeWidth, minWidth: 100, nameColumnWidth: treeWidth, resizable: false }}
                metrics={{ trackWidthRem: width / viewport.rem }}
                rowCheckboxes={false}
                infiniteScroll={false}
                zoomControl={false}
                wheelZoom={false}
                timelineLines="both"
                dependencyLines={project}
                nowIndicator={!historical}
                interactions={{ drag: editable, resize: editable, selectSlot: false }}
                onEventClick={onOpenTask ? (occurrence) => onOpenTask(occurrence.eventId) : undefined}
                onResourceClick={onOpenTask ? ({ resource }) => onOpenTask(resource.id) : undefined}
                onEventUpdate={(proposal) => {
                    if (!editable || !onSchedule) return false;
                    const dates = scheduleDates(proposal.start, proposal.end);
                    if (!dates) return false;
                    onSchedule(proposal.event.id, dates);
                    return true;
                }}
            >
                <GanttView className="[--border:var(--color-neutral-200)] [--color-border:var(--border)] dark:[--border:color-mix(in_oklab,var(--color-neutral-700)_70%,transparent)]" />
            </Gantt>
        </div>
    );
}
