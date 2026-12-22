import { Bell, CalendarDays, Repeat2 } from 'lucide-react';

import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFormatters } from '@/i18n';
import { type Change, intervals, nextDue, type Task } from './tasks';

export function TaskSchedule({ task, edit }: { task: Task; edit: (change: Change) => void }) {
    const { numericDate, clockTime } = useFormatters();
    const { t: tPlan } = useTranslation('planning');

    const presets = new Map([
        [0, tPlan('atDue')],
        [5, tPlan('leadMinutes', { count: 5 })],
        [15, tPlan('leadMinutes', { count: 15 })],
        [30, tPlan('leadMinutes', { count: 30 })],
        [60, tPlan('hourBefore')],
        [1440, tPlan('dayBefore')],
        [10080, tPlan('weekBefore')],
    ]);
    const reminderOptions = [
        { value: 'none', label: tPlan('none') },
        ...Array.from(presets, ([value, label]) => ({ value: String(value), label })),
        { value: 'custom', label: tPlan('custom') },
    ];
    const intervalOptions = {
        none: tPlan('none'),
        daily: tPlan(intervals.daily),
        weekly: tPlan(intervals.weekly),
        monthly: tPlan(intervals.monthly),
        yearly: tPlan(intervals.yearly),
    };
    const basisOptions = { schedule: tPlan('fixed'), completion: tPlan('afterCompletion') };
    const { due_date: date, due_time: time, recurrence_interval: interval, reminder_minutes: minutes } = task;
    const next = nextDue(task);
    return (
        <div className="grid gap-3">
            <InspectorSection title={tPlan('due')} icon={<CalendarDays />}>
                <div className="grid min-w-0 gap-3">
                    <label className="grid min-w-0 gap-1" htmlFor="task-date">
                        {tPlan('date')}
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
                        {tPlan('time')}
                        <Input
                            id="task-time"
                            type="time"
                            disabled={!date}
                            value={time?.slice(0, 5) ?? ''}
                            onChange={(e) => edit({ due_time: e.target.value || null })}
                        />
                    </label>
                    <span className="text-xs text-muted-foreground">
                        {task.timezone} {tPlan('defaultTime', { time: clockTime('09:00') })}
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
                            {tPlan('removeSchedule')}
                        </Button>
                    )}
                </div>
            </InspectorSection>
            {date && (
                <>
                    <InspectorSection title={tPlan('reminder')} icon={<Bell />}>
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
                                <SelectTrigger className="w-full" aria-label={tPlan('reminder')}>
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
                                        {tPlan('minutesBefore')}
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
                                    <Button type="submit">{tPlan('ok')}</Button>
                                </form>
                            )}
                        </div>
                    </InspectorSection>
                    <InspectorSection title={tPlan('recurrence')} icon={<Repeat2 />}>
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
                                <SelectTrigger className="w-full" aria-label={tPlan('interval')}>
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
                                        <SelectTrigger className="w-full" aria-label={tPlan('basis')}>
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
                                        {next ? tPlan('nextDue', { date: numericDate(next) }) : tPlan('completionHint')}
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
