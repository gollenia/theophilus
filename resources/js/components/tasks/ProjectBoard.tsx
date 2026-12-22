import { Check, CircleDashed, Link2, LockKeyhole, Paperclip, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { completionLocked } from '@/components/tasks/projectTasks';
import { SubtaskColor } from '@/components/tasks/SubtaskColor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useFormatters } from '@/i18n';
import { projectOrder } from './projectTasks';
import { SortableTaskBoard } from './TaskBoard';
import { TaskTitleInput } from './TaskTitleInput';
import type { Subtask, SubtaskFields, Task } from './tasks';

export function AddSubtask({ save, close }: { save: (title: string) => Promise<boolean>; close: () => void }) {
    const { t: tPlan } = useTranslation('planning');

    const [title, setTitle] = useState('');
    const [saving, setSaving] = useState(false);
    return (
        <form
            className="flex items-center gap-2 py-3 max-md:flex-wrap max-md:justify-end max-md:[&>button]:h-11"
            onSubmit={async (e) => {
                e.preventDefault();
                if (!title.trim() || saving) return;
                setSaving(true);
                if (await save(title.trim())) close();
                setSaving(false);
            }}
        >
            <Input
                ref={focusTitle}
                className="max-md:h-11 max-md:basis-full"
                aria-label={tPlan('newSubtask')}
                placeholder={tPlan('subtaskTitle')}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === 'Escape') close();
                }}
                maxLength={255}
            />
            <Button type="submit" disabled={saving || !title.trim()}>
                {tPlan('add')}
            </Button>
            <Button type="button" variant="ghost" onClick={close}>
                {tPlan('cancel')}
            </Button>
        </form>
    );
}

function focusTitle(input: HTMLInputElement | null) {
    input?.focus();
}

export type EditSubtask = (item: Subtask, fields: SubtaskFields) => Promise<boolean>;
const grid =
    'grid-cols-1 gap-2 @[46rem]/project:grid-cols-[minmax(12rem,2fr)_6rem_6rem_6rem_minmax(7rem,1fr)_5rem] @[46rem]/project:items-center';
export function ProjectBoard({
    items,
    board,
    edit,
    open,
    add,
}: {
    items: Subtask[];
    board: boolean;
    edit: EditSubtask;
    open: (item: Subtask) => void;
    add: (status: Task['status']) => void;
}) {
    const { calendarDay, percent } = useFormatters();
    const { t: tPlan } = useTranslation('planning');

    const [renaming, rename] = useState<Subtask['id']>();
    const titles = new Map(items.map((item) => [item.id, item.title]));
    function row(item: Subtask) {
        const locked = completionLocked(item);
        const dependencies = item.dependency_ids?.map((id) => titles.get(id)).join(', ');
        const count = item.attachments?.length ?? 0;
        const material = (
            <span className="flex items-center gap-2">
                {item.article && (
                    <span title={item.article.title}>
                        <Link2 size={15} aria-label={item.article.title} />
                    </span>
                )}
                {count > 0 && (
                    <span className="flex items-center gap-1">
                        <Paperclip size={14} aria-label={tPlan('attachments')} />
                        {count}
                    </span>
                )}
            </span>
        );
        const blockers = dependencies && (
            <span className="flex min-w-0 max-w-full items-center gap-1" title={dependencies}>
                {item.is_blocked && (
                    <LockKeyhole className="shrink-0 text-amber-600" size={14} aria-label={tPlan('blocked')} />
                )}
                <span className="truncate">{dependencies}</span>
            </span>
        );
        const progress = (
            <span className="flex items-center gap-2 tabular-nums">
                <span className="h-1 w-10 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
                    <span className="block h-full bg-foreground" style={{ width: `${item.progress}%` }} />
                </span>
                {percent(item.progress / 100)}
            </span>
        );
        const title = (
            <div className="flex min-w-0 items-center gap-2">
                <button
                    type="button"
                    aria-label={locked ? tPlan('blockedHint') : item.completed ? tPlan('reopen') : tPlan('checkOff')}
                    disabled={locked}
                    title={locked ? tPlan('blockedHint') : undefined}
                    onClick={() => edit(item, { completed: !item.completed })}
                    className={`grid size-5 shrink-0 max-md:relative max-md:size-6 max-md:after:absolute max-md:after:-inset-2 place-items-center rounded-full border disabled:cursor-not-allowed disabled:opacity-50 ${item.completed ? 'bg-foreground text-background' : 'border-neutral-400'}`}
                >
                    {item.completed ? (
                        <Check size={14} />
                    ) : locked ? (
                        <LockKeyhole size={13} />
                    ) : item.status === 'in_progress' ? (
                        <CircleDashed size={13} />
                    ) : null}
                </button>
                <SubtaskColor color={item.color} />
                {renaming === item.id ? (
                    <TaskTitleInput
                        label={tPlan('renameSubtask')}
                        title={item.title}
                        finish={(value) => {
                            rename(undefined);
                            if (value !== item.title) edit(item, { title: value });
                        }}
                    />
                ) : (
                    <button
                        type="button"
                        onClick={() => open(item)}
                        className={`min-w-0 flex-1 text-left font-medium max-md:min-h-11 max-md:text-[17px] wrap-anywhere hover:underline ${item.completed ? 'text-muted-foreground line-through' : ''}`}
                    >
                        {item.title}
                    </button>
                )}
                {!board && (
                    <Button
                        size="icon-xs"
                        variant="ghost"
                        aria-label={tPlan('rename')}
                        className="text-muted-foreground max-md:size-11 md:pointer-fine:opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100"
                        onClick={() => rename(item.id)}
                    >
                        <Pencil />
                    </Button>
                )}
            </div>
        );
        return (
            <article
                className={
                    board
                        ? 'rounded-lg border border-neutral-300 bg-background p-3 shadow-xs dark:border-neutral-700'
                        : 'group/row border-b border-neutral-300 py-4 dark:border-neutral-700 max-md:mt-3 max-md:rounded-xl max-md:border max-md:bg-card max-md:py-2 max-md:px-3'
                }
            >
                <div className={board ? '' : `grid ${grid}`}>
                    {title}
                    {!board && (
                        <button
                            type="button"
                            aria-label={tPlan('planning', { title: item.title })}
                            className="col-span-5 hidden grid-cols-subgrid items-center text-left text-xs text-muted-foreground @[46rem]/project:grid"
                            onClick={() => open(item)}
                        >
                            <span>{calendarDay(item.start_date)}</span>
                            <span>{calendarDay(item.due_date)}</span>
                            {progress}
                            {blockers || <span>–</span>}
                            {material}
                        </button>
                    )}
                </div>
                <button
                    type="button"
                    onClick={() => open(item)}
                    className={`mt-2 max-md:mt-0 max-md:pl-8 max-md:min-h-11 max-md:text-sm flex w-full flex-wrap items-center gap-x-3 gap-y-1 pl-7 text-xs text-muted-foreground ${board ? '' : '@[46rem]/project:hidden'}`}
                >
                    {progress}
                    {(item.start_date || item.due_date) && (
                        <span>
                            {calendarDay(item.start_date)} – {calendarDay(item.due_date)}
                        </span>
                    )}
                    {blockers}
                    {material}
                </button>
            </article>
        );
    }
    return (
        <div className="@container/project">
            {!board && (
                <div
                    className={`${grid} hidden border-b border-neutral-300 py-3 text-xs font-medium text-muted-foreground @[46rem]/project:grid dark:border-neutral-700`}
                >
                    <span>{tPlan('subtask')}</span>
                    <span>{tPlan('start')}</span>
                    <span>{tPlan('end')}</span>
                    <span>{tPlan('progress')}</span>
                    <span>{tPlan('predecessors')}</span>
                    <span>{tPlan('materials')}</span>
                </div>
            )}
            <SortableTaskBoard
                key={board ? 'board' : 'list'}
                tasks={items}
                renderTask={row}
                renderCreate={
                    board
                        ? (status) => (
                              <Button
                                  variant="ghost"
                                  className="justify-start text-muted-foreground"
                                  onClick={() => add(status)}
                              >
                                  <Plus />
                                  {tPlan('subtask')}
                              </Button>
                          )
                        : undefined
                }
                onMove={(item, status, target, index) => {
                    if (items.some((t) => typeof t.id !== 'number')) return;
                    edit(item, { status, order_ids: projectOrder(items, item, target, index) });
                }}
            />
        </div>
    );
}
