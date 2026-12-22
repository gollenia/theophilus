import { Check, CornerDownLeft, LockKeyhole, Plus, X } from 'lucide-react';
import { type RefObject, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { completionLocked } from '@/components/tasks/projectTasks';
import { SubtaskColor } from '@/components/tasks/SubtaskColor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { TaskTitleInput } from './TaskTitleInput';
import type { Change, Task } from './tasks';

type ChecklistProps = {
    task: Task;
    active: boolean;
    expanded: boolean;
    input: RefObject<HTMLInputElement | null>;
    dismiss: () => void;
    edit: (change: Change) => Promise<boolean>;
};

export function TaskChecklist({ task, active, expanded, input, dismiss, edit }: ChecklistProps) {
    const { t: tPlan } = useTranslation('planning');

    const [draft, setDraft] = useState('');
    const [editing, setEditing] = useState<{ index: number; height: number } | null>(null);
    const { subtasks } = task;
    async function add() {
        const title = draft.trim();
        if (!title) return;
        setDraft('');
        input.current?.focus();
        const saved = await edit({ subtask: { action: 'add', id: crypto.randomUUID(), title } });
        if (!saved) setDraft((current) => current || title);
    }
    return (
        <div
            id={`subtasks-${task.id}`}
            inert={!expanded}
            className={`grid transition-[grid-template-rows] motion-reduce:transition-none ${expanded ? 'mt-3 max-md:mt-1 grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
        >
            <div className="flex min-h-0 flex-col gap-2 overflow-hidden max-md:gap-0">
                {subtasks.map((item, index) => (
                    <div
                        key={item.id}
                        style={{ minHeight: editing?.index === index ? editing.height : undefined }}
                        className="group/subtask flex items-start gap-2 py-0.5 text-sm max-md:items-center max-md:text-base"
                    >
                        <label className="contents max-md:relative max-md:flex max-md:h-11 max-md:w-9 max-md:shrink-0 max-md:items-center max-md:justify-center max-md:-mr-2">
                            <input
                                type="checkbox"
                                aria-label={item.title}
                                disabled={completionLocked(item)}
                                title={completionLocked(item) ? tPlan('blockedHint') : undefined}
                                checked={item.completed}
                                className="mt-0.5 size-4 shrink-0 accent-foreground disabled:cursor-not-allowed max-md:mt-0 max-md:size-5 max-md:appearance-none max-md:rounded-full max-md:border max-md:border-muted-foreground/50 max-md:checked:bg-foreground max-md:focus-visible:ring-2 max-md:focus-visible:ring-ring"
                                onChange={() =>
                                    edit({
                                        subtask: {
                                            action: 'update',
                                            id: item.id,
                                            fields: { completed: !item.completed },
                                        },
                                    })
                                }
                            />
                            {item.completed && (
                                <Check size={14} className="pointer-events-none absolute text-background md:hidden" />
                            )}
                            {completionLocked(item) && (
                                <LockKeyhole
                                    size={12}
                                    className="pointer-events-none absolute text-muted-foreground md:hidden"
                                />
                            )}
                        </label>
                        <SubtaskColor color={item.color} />
                        {editing?.index === index ? (
                            <TaskTitleInput
                                title={item.title}
                                label={tPlan('editSubtask')}
                                finish={(title) => {
                                    setEditing(null);
                                    if (title !== item.title)
                                        edit({ subtask: { action: 'update', id: item.id, fields: { title } } });
                                }}
                            />
                        ) : (
                            <button
                                type="button"
                                className={`min-w-0 wrap-anywhere text-left max-md:min-h-11 hover:underline ${item.completed ? 'text-muted-foreground line-through' : ''}`}
                                onClick={(event) =>
                                    setEditing({
                                        index,
                                        height: event.currentTarget.parentElement?.getBoundingClientRect().height ?? 0,
                                    })
                                }
                            >
                                {item.title}
                            </button>
                        )}
                        <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            aria-label={tPlan('removeNamed', { title: item.title })}
                            title={tPlan('removeSubtask')}
                            className="-my-0.5 ml-auto shrink-0 max-md:size-10 text-muted-foreground hover:text-destructive pointer-fine:opacity-0 group-hover/subtask:opacity-100 focus-visible:opacity-100"
                            onClick={() => edit({ subtask: { action: 'delete', id: item.id } })}
                        >
                            <X />
                        </Button>
                    </div>
                ))}
                {active && (
                    <form
                        onBlur={(event) => {
                            if (!event.currentTarget.contains(event.relatedTarget)) dismiss();
                        }}
                        className="flex items-center gap-2 py-1 pr-1 text-sm"
                        onSubmit={(event) => {
                            event.preventDefault();
                            add();
                        }}
                    >
                        <Plus size={16} aria-hidden="true" className="shrink-0 text-muted-foreground" />
                        <Input
                            ref={input}
                            value={draft}
                            aria-label={tPlan('addSubtask')}
                            placeholder={tPlan('addSubtask')}
                            maxLength={255}
                            className="flex-1"
                            onChange={(event) => setDraft(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Escape') {
                                    event.stopPropagation();
                                    setDraft('');
                                    event.currentTarget.blur();
                                }
                            }}
                        />
                        {draft.trim() && (
                            <Button
                                onMouseDown={(event) => event.preventDefault()}
                                type="submit"
                                size="icon"
                                variant="ghost"
                                aria-label={tPlan('saveSubtask')}
                            >
                                <CornerDownLeft />
                            </Button>
                        )}
                    </form>
                )}
            </div>
        </div>
    );
}
