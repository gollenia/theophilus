import { useMemo, useState } from 'react';
import { SubtaskColor } from '@/components/tasks/SubtaskColor';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { GanttTimeline } from '@/components/views/gantt/GanttTimeline';
import type { EditSubtask } from './ProjectBoard';
import { displayDay, projectSchedule } from './projectTasks';
import type { Subtask } from './tasks';

export function ProjectGantt({
    items,
    open,
    edit,
}: {
    edit: EditSubtask;
    items: Subtask[];
    open: (item: Subtask) => void;
}) {
    const { tasks, missing } = useMemo(() => projectSchedule(items), [items]);
    const [months, setMonths] = useState(0);
    return (
        <>
            {tasks.length > 0 && (
                <>
                    <div className="my-4 flex justify-end">
                        <ButtonGroup aria-label="Zeitraum">
                            {[
                                [0, 'Gesamt'],
                                [1, '1 Monat'],
                                [3, '3 Monate'],
                                [6, '6 Monate'],
                            ].map(([value, label]) => (
                                <Button
                                    key={value}
                                    size="sm"
                                    aria-pressed={months === value}
                                    variant={months === value ? 'default' : 'outline'}
                                    onClick={() => setMonths(Number(value))}
                                >
                                    {label}
                                </Button>
                            ))}
                        </ButtonGroup>
                    </div>
                    <GanttTimeline
                        project
                        tasks={tasks}
                        settings={{ visible_months: months || null, initial_position: 'start' }}
                        onSchedule={(id, dates) => {
                            const item = items.find((t) => String(t.id) === id);
                            if (item) void edit(item, dates);
                        }}
                        onOpenTask={(id) => {
                            const item = items.find((t) => String(t.id) === id);
                            if (item) open(item);
                        }}
                    />
                </>
            )}
            {missing.length > 0 && (
                <section className="mt-6">
                    <h2 className="mb-2 text-sm font-medium">Noch nicht eingeplant</h2>
                    {missing.map((item) => (
                        <button
                            type="button"
                            className="flex w-full items-center justify-between gap-3 border-t border-neutral-300 py-3 text-left text-sm hover:bg-muted/40 dark:border-neutral-700"
                            key={item.id}
                            onClick={() => open(item)}
                        >
                            <SubtaskColor color={item.color} />
                            <span className="flex-1 truncate">{item.title}</span>
                            <span className="shrink-0 text-muted-foreground">
                                {item.start_date
                                    ? `Ab ${displayDay(item.start_date)}`
                                    : item.due_date
                                      ? `Bis ${displayDay(item.due_date)}`
                                      : 'Termin festlegen'}
                            </span>
                        </button>
                    ))}
                </section>
            )}
        </>
    );
}
