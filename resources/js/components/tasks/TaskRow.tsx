import { Link, router } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    Check,
    ChevronRight,
    Ellipsis,
    ListFilter,
    LockKeyhole,
    Plus,
    SquareArrowOutUpRight,
    TextAlignStart,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { projectLocked } from '@/components/tasks/projectTasks';
import { Button } from '@/components/ui/button';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CircularProgress } from '@/components/ui/progress';
import { ControlTooltip } from '@/components/ui/tooltip';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { workspaceColor } from '@/lib/color-palette';
import { TaskChecklist } from './TaskChecklist';
import { TaskDescription } from './TaskDescription';
import { TaskDueDate } from './TaskDueDate';
import { TaskMetadata } from './TaskMetadata';
import { TaskTitleInput } from './TaskTitleInput';
import { type Change, statuses, type Task } from './tasks';
export function TaskRow({
    task,
    mobile,
    board,
    workspace,
    workspaceSelected,
    onWorkspaceFilter,
    projectUrl,
    active,
    setSubtaskTarget,
    open,
    edit,
    archived,
    onArchive,
    remove,
}: {
    task: Task;
    mobile: boolean;
    board: boolean;
    workspace?: WorkspaceSummary;
    workspaceSelected: boolean;
    projectUrl: string;
    onWorkspaceFilter: () => void;
    active: boolean;
    setSubtaskTarget: (id: number | null) => void;
    open: () => void;
    edit: (change: Change) => Promise<boolean>;
    archived: boolean;
    onArchive: () => void;
    remove: () => void;
}) {
    const { t: tPlan } = useTranslation('planning');

    const { t } = useTranslation('common');
    const workspaceName = workspace?.name ?? t('workspace.general');
    const [expanded, setExpanded] = useState(!board);
    const input = useRef<HTMLInputElement>(null);
    const descriptionInput = useRef<HTMLTextAreaElement>(null);
    const [editingDescription, setEditingDescription] = useState(false);
    const focusInput = useRef<'subtask' | 'description' | null>(null);
    const [renameHeight, setRenameHeight] = useState<number>();
    const openTimer = useRef<number | undefined>(undefined);
    const touch = useRef(false);
    useEffect(() => () => window.clearTimeout(openTimer.current), []);
    function showSubtaskInput() {
        setSubtaskTarget(task.id);
        setExpanded(true);
    }
    const done = task.status === 'completed';
    const locked = projectLocked(task);
    const count = task.subtasks.filter((s) => s.completed).length;
    const progress = task.subtasks.length
        ? task.subtasks.reduce((sum, item) => sum + item.progress, 0) / task.subtasks.length
        : 0;
    function restoreFocus() {
        if (!focusInput.current) return true;
        const target = focusInput.current === 'description' ? descriptionInput : input;
        focusInput.current = null;
        return target.current;
    }

    function menuItems(
        Item: typeof ContextMenuItem | typeof DropdownMenuItem,
        Separator: typeof ContextMenuSeparator | typeof DropdownMenuSeparator,
    ) {
        return (
            <>
                <Item
                    onClick={() => {
                        focusInput.current = 'subtask';
                        showSubtaskInput();
                    }}
                >
                    <Plus />
                    {tPlan('addSubtask')}
                </Item>
                {!board && (
                    <Item
                        onClick={() => {
                            focusInput.current = 'description';
                            setEditingDescription(true);
                        }}
                    >
                        <TextAlignStart />
                        {task.description?.trim() ? tPlan('editDescription') : tPlan('addDescription')}
                    </Item>
                )}
                {!!task.subtasks.length && (
                    <Item onClick={() => router.visit(projectUrl)}>
                        <SquareArrowOutUpRight />
                        {tPlan('openProject')}
                    </Item>
                )}
                <Item onClick={onWorkspaceFilter}>
                    <ListFilter />
                    <span className="truncate">
                        {t(workspaceSelected ? 'workspace.removeFilter' : 'workspace.applyFilter', {
                            name: workspaceName,
                        })}
                    </span>
                </Item>
                <Item onClick={open}>{tPlan('edit')}</Item>
                <Separator />
                {(Object.keys(statuses) as Task['status'][]).map((status) => (
                    <Item key={status} disabled={locked && status === 'completed'} onClick={() => edit({ status })}>
                        {tPlan(statuses[status])}
                        {task.status === status && <Check />}
                    </Item>
                ))}
                <Separator />
                {done && (
                    <Item onClick={onArchive}>
                        {archived ? <ArchiveRestore /> : <Archive />}
                        {tPlan(archived ? 'restoreTask' : 'archiveNow')}
                    </Item>
                )}
                <Item variant="destructive" onClick={remove}>
                    {tPlan('delete')}
                </Item>
            </>
        );
    }

    const toggle = task.subtasks.length > 0 && (
        <button
            type="button"
            className="-ml-1 grid size-6 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground max-md:ml-0 max-md:size-11"
            aria-label={expanded ? tPlan('collapse') : tPlan('expand')}
            aria-expanded={expanded}
            aria-controls={`subtasks-${task.id}`}
            onClick={() => setExpanded(!expanded)}
        >
            <ChevronRight size={17} className={expanded ? 'max-md:-rotate-90 md:rotate-90' : 'max-md:rotate-90'} />
        </button>
    );
    const details = task.subtasks.length > 0 && (
        <>
            <ControlTooltip label={tPlan('progressCount', { done: count, count: task.subtasks.length })} side="top">
                <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={`subtasks-${task.id}`}
                    aria-label={tPlan('progressCount', { done: count, count: task.subtasks.length })}
                    onClick={() => setExpanded(!expanded)}
                    className="relative flex h-6 max-md:h-11 shrink-0 items-center gap-1.5 text-xs text-muted-foreground tabular-nums"
                >
                    {mobile ? (
                        <CircularProgress value={progress} />
                    ) : (
                        <span className="h-0.5 w-10 overflow-hidden rounded-full bg-neutral-200 sm:w-16 dark:bg-neutral-700">
                            <span
                                className="block h-full rounded-full bg-black transition-[width] motion-reduce:transition-none dark:bg-white"
                                style={{ width: `${progress}%` }}
                            />
                        </span>
                    )}
                    {count}/{task.subtasks.length}
                </button>
            </ControlTooltip>
            {!mobile && (
                <ControlTooltip label={tPlan('openProject')} side="top">
                    <Link
                        href={projectUrl}
                        draggable={false}
                        aria-label={tPlan('openNamed', { title: task.title })}
                        className="grid size-7 max-md:size-11 shrink-0 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                        <SquareArrowOutUpRight size={16} />
                    </Link>
                </ControlTooltip>
            )}
        </>
    );
    const metadata = <TaskMetadata task={task} board={board} />;
    const spaceMetadata = !details && (task.tags.length > 0 || (!board && task.status === 'in_progress'));
    return (
        <ContextMenu>
            <ContextMenuTrigger
                render={<article />}
                onPointerDownCapture={(event) => {
                    touch.current = event.pointerType === 'touch';
                    window.clearTimeout(openTimer.current);
                }}
                // Leave touch holds to the sortable item. Touch users have the overflow menu.
                onTouchStart={(event) => event.preventBaseUIHandler()}
                onContextMenu={(event) => {
                    if ('pointerType' in event.nativeEvent && event.nativeEvent.pointerType === 'touch')
                        event.preventBaseUIHandler();
                }}
                onClick={(event) => {
                    const target = event.target;
                    if (
                        event.defaultPrevented ||
                        !(target instanceof Element) ||
                        !event.currentTarget.contains(target) ||
                        target.closest('button, a, input, textarea, select, label, form, [contenteditable="true"]')
                    )
                        return;
                    open();
                }}
                style={{ borderLeftWidth: 3, borderLeftColor: workspaceColor(workspace?.color) }}
                className={`group border ${board ? 'rounded-lg bg-background px-2 py-3 shadow-xs' : 'mt-3 rounded-xl bg-card px-2 py-5 max-md:px-3 max-md:py-2'} border-neutral-300 dark:border-neutral-700 transition-colors ${active ? 'bg-muted/60' : 'hover:bg-neutral-100/20 dark:hover:bg-neutral-800/60'}`}
            >
                <div className="flex items-start gap-2">
                    {!mobile && !board && <div className="w-5 shrink-0">{toggle}</div>}
                    <ControlTooltip label={locked ? tPlan('blockedHint') : tPlan(statuses[task.status])} side="top">
                        <button
                            type="button"
                            aria-label={locked ? tPlan('blockedHint') : done ? tPlan('reopen') : tPlan('complete')}
                            disabled={locked}
                            className={`mt-0.5 mr-1 grid size-5 shrink-0 place-items-center max-md:relative max-md:mt-2.5 max-md:size-6 max-md:mr-0 max-md:after:absolute max-md:after:-inset-2.5 rounded-full border transition-colors disabled:cursor-not-allowed enabled:hover:border-foreground ${done ? 'bg-foreground text-background' : 'border-muted-foreground/50'}`}
                            onClick={() => edit({ status: done ? 'pending' : 'completed' })}
                        >
                            {done && <Check size={14} />}
                            {locked && <LockKeyhole className="text-muted-foreground md:hidden" size={13} />}
                        </button>
                    </ControlTooltip>
                    <div className="min-w-0 flex-1">
                        <div
                            className={
                                mobile
                                    ? 'flex items-start'
                                    : board
                                      ? 'flex flex-wrap items-center justify-end gap-2'
                                      : 'flex items-start justify-between gap-3'
                            }
                        >
                            <div
                                style={{ minHeight: renameHeight }}
                                className={`relative flex min-w-0 ${board && !mobile ? 'basis-full' : 'flex-1'} flex-wrap items-baseline gap-x-3 gap-y-1 max-md:min-h-11 max-md:content-center max-md:py-2`}
                            >
                                {renameHeight !== undefined ? (
                                    <TaskTitleInput
                                        title={task.title}
                                        label={tPlan('renameTask')}
                                        className="font-medium"
                                        finish={(title) => {
                                            setRenameHeight(undefined);
                                            if (title !== task.title) edit({ title });
                                        }}
                                    />
                                ) : (
                                    <button
                                        type="button"
                                        className={`min-w-0 wrap-anywhere text-left font-medium max-md:text-[17px] max-md:font-semibold ${board ? 'cursor-inherit' : ''} ${done ? 'text-muted-foreground line-through' : ''}`}
                                        onClick={(event) => {
                                            window.clearTimeout(openTimer.current);
                                            if (!event.detail || touch.current) {
                                                open();
                                            } else if (event.detail === 1) {
                                                openTimer.current = window.setTimeout(open, 400);
                                            }
                                        }}
                                        onDoubleClick={(event) => {
                                            if (touch.current) return;
                                            window.clearTimeout(openTimer.current);
                                            setRenameHeight(
                                                event.currentTarget.parentElement?.getBoundingClientRect().height,
                                            );
                                        }}
                                    >
                                        {task.title}
                                    </button>
                                )}
                                <TaskDueDate task={task} />
                            </div>
                            {mobile ? toggle : details}
                            <DropdownMenu>
                                <DropdownMenuTrigger
                                    render={
                                        <Button
                                            type="button"
                                            aria-label={tPlan('menu')}
                                            variant="ghost"
                                            size="icon"
                                            className="-mr-2 size-11 md:-my-2 md:size-10 shrink-0 md:hidden pointer-coarse:md:inline-flex"
                                        />
                                    }
                                >
                                    <Ellipsis />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                    align="end"
                                    className="w-60 [&_[role=menuitem]]:min-h-10"
                                    finalFocus={restoreFocus}
                                >
                                    {menuItems(DropdownMenuItem, DropdownMenuSeparator)}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                        {!board && (
                            <TaskDescription
                                input={descriptionInput}
                                description={task.description}
                                editing={editingDescription}
                                setEditing={setEditingDescription}
                                save={(description) => edit({ description })}
                            />
                        )}
                        {mobile ? (
                            <div
                                className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground [&>div]:contents ${spaceMetadata ? 'mt-2' : ''}`}
                            >
                                {metadata}
                                {details}
                            </div>
                        ) : (
                            metadata
                        )}
                        {(active || task.subtasks.length > 0) && (
                            <TaskChecklist
                                task={task}
                                active={active}
                                expanded={expanded || task.subtasks.length === 0}
                                input={input}
                                dismiss={() => setSubtaskTarget(null)}
                                edit={edit}
                            />
                        )}
                    </div>
                </div>
            </ContextMenuTrigger>
            <ContextMenuContent finalFocus={restoreFocus}>
                {menuItems(ContextMenuItem, ContextMenuSeparator)}
            </ContextMenuContent>
        </ContextMenu>
    );
}
