import { Bell, CalendarDays, Repeat2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { type Change, intervals, nextDue, type Task } from './tasks';

const presets = new Map([
    [0, 'Zum Zieldatum'],
    [5, '5 Minuten vorher'],
    [15, '15 Minuten vorher'],
    [30, '30 Minuten vorher'],
    [60, '1 Stunde vorher'],
    [1440, '1 Tag vorher'],
    [10080, '1 Woche vorher'],
]);
const reminderOptions = [
    { value: 'none', label: 'Keine' },
    ...Array.from(presets, ([value, label]) => ({ value: String(value), label })),
    { value: 'custom', label: 'Benutzerdefiniert' },
];
const intervalOptions = { none: 'Keine', ...intervals };
const basisOptions = { schedule: 'Fester Zeitplan', completion: 'Ab Erledigung' };
export function TaskSchedule({ task, edit }: { task: Task; edit: (change: Change) => void }) {
    const { due_date: date, due_time: time, recurrence_interval: interval, reminder_minutes: minutes } = task;
    const next = nextDue(task);
    return (
        <div className="grid gap-3">
            <InspectorSection title="Zieldatum" icon={<CalendarDays />}>
                <div className="grid min-w-0 gap-3">
                    <label className="grid min-w-0 gap-1" htmlFor="task-date">
                        Datum
                        <Input
                            id="task-date"
                            type="date"
                            value={date ?? ''}
                            onChange={(e) => {
                                if (e.target.value)
                                    edit({ due_date: e.target.value, recurrence_anchor_date: e.target.value });
                            }}
                        />
                    </label>
                    <label className="grid min-w-0 gap-1" htmlFor="task-time">
                        Uhrzeit
                        <Input
                            id="task-time"
                            type="time"
                            disabled={!date}
                            value={time?.slice(0, 5) ?? ''}
                            onChange={(e) => edit({ due_time: e.target.value || null })}
                        />
                    </label>
                    <span className="text-xs text-muted-foreground">
                        {task.timezone} · Ohne Uhrzeit gilt 09:00 für Erinnerungen.
                    </span>
                    {date && (
                        <Button
                            variant="outline"
                            onClick={() =>
                                edit({
                                    due_date: null,
                                    due_time: null,
                                    reminder_minutes: null,
                                    recurrence_basis: null,
                                    recurrence_interval: null,
                                })
                            }
                        >
                            Termin und Regeln entfernen
                        </Button>
                    )}
                </div>
            </InspectorSection>
            {date && (
                <>
                    <InspectorSection title="Erinnerung" icon={<Bell />}>
                        <div className="grid min-w-0 gap-3">
                            <Select<string>
                                items={reminderOptions}
                                value={minutes === null ? 'none' : presets.has(minutes) ? String(minutes) : 'custom'}
                                onValueChange={(value) =>
                                    value !== null &&
                                    edit({
                                        reminder_minutes:
                                            value === 'custom' ? 10 : value === 'none' ? null : Number(value),
                                    })
                                }
                            >
                                <SelectTrigger className="w-full" aria-label="Erinnerung">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {reminderOptions.map(({ value, label }) => (
                                        <SelectItem key={value} value={value}>
                                            {label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {minutes !== null && (
                                <form
                                    className="flex items-end gap-2"
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        edit({
                                            reminder_minutes: Number(new FormData(e.currentTarget).get('minutes')),
                                        });
                                    }}
                                >
                                    <label className="grid min-w-0 gap-1" htmlFor="task-number">
                                        Minuten vorher
                                        <Input
                                            name="minutes"
                                            key={minutes}
                                            id="task-number"
                                            type="number"
                                            required
                                            min={0}
                                            max={525600}
                                            defaultValue={minutes}
                                        />
                                    </label>
                                    <Button type="submit">OK</Button>
                                </form>
                            )}
                        </div>
                    </InspectorSection>
                    <InspectorSection title="Wiederholung" icon={<Repeat2 />}>
                        <div className="grid min-w-0 gap-3">
                            <Select<string>
                                items={intervalOptions}
                                value={interval ?? 'none'}
                                onValueChange={(value) =>
                                    value !== null &&
                                    edit({
                                        recurrence_interval: (value === 'none'
                                            ? null
                                            : value) as Task['recurrence_interval'],
                                        recurrence_basis:
                                            value !== 'none' ? (task.recurrence_basis ?? 'schedule') : null,
                                        recurrence_anchor_date: date,
                                    })
                                }
                            >
                                <SelectTrigger className="w-full" aria-label="Intervall">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {Object.entries(intervalOptions).map(([value, label]) => (
                                        <SelectItem key={value} value={value}>
                                            {label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {interval && (
                                <>
                                    <Select<string>
                                        items={basisOptions}
                                        value={task.recurrence_basis ?? 'schedule'}
                                        onValueChange={(value) =>
                                            value !== null &&
                                            edit({ recurrence_basis: value as Task['recurrence_basis'] })
                                        }
                                    >
                                        <SelectTrigger className="w-full" aria-label="Berechnung">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {Object.entries(basisOptions).map(([value, label]) => (
                                                <SelectItem key={value} value={value}>
                                                    {label}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <p className="text-muted-foreground">
                                        {next
                                            ? `Nächster Termin bei Erledigung heute: ${next}`
                                            : 'Der nächste Termin richtet sich nach dem Erledigungsdatum.'}
                                    </p>
                                </>
                            )}
                        </div>
                    </InspectorSection>
                </>
            )}
        </div>
    );
}
