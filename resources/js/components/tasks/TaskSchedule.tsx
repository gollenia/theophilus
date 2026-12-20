import { Bell, CalendarDays, Repeat2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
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
export function TaskSchedule({ task, edit }: { task: Task; edit: (change: Change) => void }) {
    const { due_date: date, due_time: time, recurrence_interval: interval, reminder_minutes: minutes } = task;
    const next = nextDue(task);
    return (
        <div className="grid gap-1">
            <Popover>
                <PopoverTrigger render={<Button variant="ghost" className="justify-start" />}>
                    <CalendarDays />{' '}
                    {date ? new Date(`${date}T12:00`).toLocaleDateString('de-AT') : 'Zieldatum hinzufügen'}{' '}
                    {time?.slice(0, 5)}
                </PopoverTrigger>
                <PopoverContent>
                    <PopoverTitle>Zieldatum</PopoverTitle>
                    <label htmlFor="task-date">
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
                    <label htmlFor="task-time">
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
                </PopoverContent>
            </Popover>
            {date && (
                <>
                    <Popover>
                        <PopoverTrigger render={<Button variant="ghost" className="justify-start" />}>
                            <Bell />
                            {minutes === null
                                ? 'Erinnerung hinzufügen'
                                : (presets.get(minutes) ?? `${minutes} Min. vorher`)}
                        </PopoverTrigger>
                        <PopoverContent>
                            <PopoverTitle>Postbox-Erinnerung</PopoverTitle>
                            <select
                                aria-label="Erinnerung"
                                className="rounded border bg-background p-2"
                                value={minutes === null ? '' : presets.has(minutes) ? minutes : 'custom'}
                                onChange={(e) =>
                                    edit({
                                        reminder_minutes:
                                            e.target.value === 'custom'
                                                ? 10
                                                : e.target.value === ''
                                                  ? null
                                                  : Number(e.target.value),
                                    })
                                }
                            >
                                <option value="">Keine</option>
                                {[...presets].map(([value, label]) => (
                                    <option key={value} value={value}>
                                        {label}
                                    </option>
                                ))}
                                <option value="custom">Benutzerdefiniert</option>
                            </select>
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
                                    <label htmlFor="task-number">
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
                        </PopoverContent>
                    </Popover>
                    <Popover>
                        <PopoverTrigger render={<Button variant="ghost" className="justify-start" />}>
                            <Repeat2 />
                            {interval ? intervals[interval] : 'Wiederholen'}
                        </PopoverTrigger>
                        <PopoverContent>
                            <PopoverTitle>Wiederholung</PopoverTitle>
                            <select
                                aria-label="Intervall"
                                className="rounded border bg-background p-2"
                                value={interval ?? ''}
                                onChange={(e) =>
                                    edit({
                                        recurrence_interval: (e.target.value || null) as Task['recurrence_interval'],
                                        recurrence_basis: e.target.value ? (task.recurrence_basis ?? 'schedule') : null,
                                        recurrence_anchor_date: date,
                                    })
                                }
                            >
                                <option value="">Keine</option>
                                {Object.entries(intervals).map(([v, label]) => (
                                    <option key={v} value={v}>
                                        {label}
                                    </option>
                                ))}
                            </select>
                            {interval && (
                                <>
                                    <select
                                        aria-label="Berechnung"
                                        className="rounded border bg-background p-2"
                                        value={task.recurrence_basis ?? ''}
                                        onChange={(e) =>
                                            edit({ recurrence_basis: e.target.value as Task['recurrence_basis'] })
                                        }
                                    >
                                        <option value="schedule">Fester Zeitplan</option>
                                        <option value="completion">Ab Erledigung</option>
                                    </select>
                                    <p className="text-muted-foreground">
                                        {next
                                            ? `Nächster Termin bei Erledigung heute: ${next}`
                                            : 'Der nächste Termin richtet sich nach dem Erledigungsdatum.'}
                                    </p>
                                </>
                            )}
                        </PopoverContent>
                    </Popover>
                </>
            )}
        </div>
    );
}
