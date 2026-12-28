import { CalendarDays, ChartNoAxesColumn, LockKeyhole, Trash2, Workflow } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { completionLocked } from '@/components/tasks/projectTasks';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { ColorPicker } from '@/components/ui/color-picker';
import { useConfirmation } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { InspectorSection } from '@/components/ui/inspector-section';
import { LabeledSlider } from '@/components/ui/labeled-slider';
import { useFormatters } from '@/i18n';
import type { EditSubtask } from './ProjectBoard';
import { TaskLinks } from './TaskLinks';
import { type Subtask, statuses, type Task } from './tasks';
import type { TaskStore } from './useTasks';

export function SubtaskDetails({
    item,
    task,
    store,
    edit,
    close,
}: {
    item: Subtask;
    task: Task;
    store: TaskStore;
    edit: EditSubtask;
    close: () => void;
}) {
    const { percent, dateTime } = useFormatters();
    const { t: tPlan } = useTranslation('planning');
    const ask = useConfirmation();

    const [progress, setProgress] = useState<number>();
    const locked = completionLocked(item);
    const dependencies = item.dependency_ids ?? [];
    return (
        <div className="grid gap-3 text-sm">
            <div className="flex items-center gap-2">
                <Input
                    className="h-11 bg-card font-semibold"
                    aria-label={tPlan('title')}
                    maxLength={255}
                    key={item.title}
                    defaultValue={item.title}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                    }}
                    onBlur={(e) => {
                        const title = e.target.value.trim() || item.title;
                        e.target.value = title;
                        if (title !== item.title) edit(item, { title });
                    }}
                />
                <ColorPicker
                    label={tPlan('subtaskColor')}
                    value={item.color ?? null}
                    onChange={(color) => edit(item, { color })}
                />
            </div>
            <InspectorSection title={tPlan('statusProgress')} icon={<ChartNoAxesColumn />}>
                <div className="grid min-w-0 gap-3">
                    <ButtonGroup aria-label={tPlan('status')} className="w-full">
                        {(Object.keys(statuses) as Task['status'][]).map((status) => (
                            <Button
                                key={status}
                                size="sm"
                                className="flex-1 px-1 text-xs"
                                variant={status === item.status ? 'default' : 'outline'}
                                disabled={locked && status === 'completed'}
                                aria-pressed={status === item.status}
                                onClick={() => edit(item, { status })}
                            >
                                {tPlan(statuses[status])}
                            </Button>
                        ))}
                    </ButtonGroup>
                    {locked && (
                        <p className="flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
                            <LockKeyhole size={14} />
                            {tPlan('blockedHint')}
                        </p>
                    )}
                    <LabeledSlider
                        max={locked ? 99 : 100}
                        label={tPlan('progressValue', { percent: percent((progress ?? item.progress) / 100) })}
                        value={progress ?? item.progress}
                        onValueChange={(value) => setProgress(Number(value))}
                        onValueCommitted={(value) => {
                            setProgress(undefined);
                            edit(item, { progress: Number(value) });
                        }}
                    />
                    <dl className="grid grid-cols-[auto_1fr] gap-2 text-xs text-muted-foreground">
                        <dt>{tPlan('started')}</dt>
                        <dd>{item.started_at ? dateTime(new Date(item.started_at)) : '–'}</dd>
                        <dt>{tPlan('completed')}</dt>
                        <dd>{item.completed_at ? dateTime(new Date(item.completed_at)) : '–'}</dd>
                    </dl>
                </div>
            </InspectorSection>
            <InspectorSection title={tPlan('period')} icon={<CalendarDays />}>
                <div className="grid gap-3">
                    {(['start_date', 'due_date'] as const).map((field) => (
                        <label htmlFor={field} key={field} className="grid gap-1">
                            {field === 'start_date' ? tPlan('start') : tPlan('end')}
                            <Input
                                id={field}
                                type="date"
                                min={field === 'due_date' ? (item.start_date ?? undefined) : undefined}
                                max={field === 'start_date' ? (item.due_date ?? undefined) : undefined}
                                key={item[field] ?? ''}
                                defaultValue={item[field] ?? ''}
                                onBlur={(e) => {
                                    const value = e.currentTarget.value || null;
                                    if (e.currentTarget.validity.valid && value !== (item[field] ?? null))
                                        edit(item, { [field]: value });
                                    else e.currentTarget.value = item[field] ?? '';
                                }}
                            />
                        </label>
                    ))}
                    <label htmlFor="estimated-minutes" className="grid gap-1">
                        {tPlan('effort')}
                        <Input
                            id="estimated-minutes"
                            type="number"
                            min={0}
                            step={1}
                            placeholder={tPlan('optional')}
                            key={item.estimated_minutes ?? ''}
                            defaultValue={item.estimated_minutes ?? ''}
                            onBlur={(e) => {
                                const value = e.target.value === '' ? null : e.target.valueAsNumber;
                                if (!e.target.validity.valid) e.target.value = String(item.estimated_minutes ?? '');
                                else if (value !== (item.estimated_minutes ?? null))
                                    edit(item, { estimated_minutes: value });
                            }}
                        />
                    </label>
                </div>
            </InspectorSection>
            {task.subtasks.length > 1 && (
                <InspectorSection title={tPlan('dependencies')} icon={<Workflow />}>
                    <fieldset className="grid min-w-0 gap-2">
                        <legend className="sr-only">{tPlan('dependsOn')}</legend>
                        {item.is_blocked && item.completed && (
                            <span className="flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
                                <LockKeyhole size={14} />
                                {tPlan('unfinished')}
                            </span>
                        )}
                        <div className="grid max-h-44 gap-2 overflow-auto">
                            {task.subtasks.map((other) => {
                                const id = other.id;
                                if (id === item.id || typeof id !== 'number') return null;
                                return (
                                    <label key={id} className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            className="size-4 shrink-0 accent-foreground"
                                            checked={dependencies.includes(id)}
                                            onChange={(e) =>
                                                edit(item, {
                                                    dependency_ids: e.target.checked
                                                        ? [...dependencies, id]
                                                        : dependencies.filter((d) => d !== id),
                                                })
                                            }
                                        />
                                        <span className="truncate">{other.title}</span>
                                    </label>
                                );
                            })}
                        </div>
                    </fieldset>
                </InspectorSection>
            )}
            <TaskLinks
                task={task}
                store={store}
                subtask={item}
                set={(articles) => edit(item, { article_id: articles[0]?.id ?? null })}
            />

            <Button
                variant="destructive"
                onClick={async () => {
                    if (
                        (await ask(tPlan('confirmSubtaskDelete'))) &&
                        (await store.edit(task.id, { subtask: { action: 'delete', id: item.id } }))
                    )
                        close();
                }}
            >
                <Trash2 />
                {tPlan('deleteSubtask')}
            </Button>
        </div>
    );
}
