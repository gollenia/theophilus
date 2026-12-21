import { Link, router } from '@inertiajs/react';
import { Check, ChevronRight, Ellipsis, Globe, Plus, SquareArrowOutUpRight, TextAlignStart } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { blockedMessage, projectLocked } from '@/components/tasks/projectTasks';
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
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceIcon } from '@/components/workspace/WorkspaceIcon';
import { colorStyle } from '@/lib/color-palette';
import { TaskChecklist } from './TaskChecklist';
import { TaskDescription } from './TaskDescription';
import { TaskDueDate } from './TaskDueDate';
import { TaskMetadata } from './TaskMetadata';
import { TaskTitleInput } from './TaskTitleInput';
import { type Change, statuses, type Task } from './tasks';
export function TaskRow({
    task,
    board,
    workspace,
    workspaceSelected,
    onWorkspaceFilter,
    projectUrl,
    active,
    setSubtaskTarget,
    open,
    edit,
    remove,
}: {
    task: Task;
    board: boolean;
    workspace?: WorkspaceSummary;
    workspaceSelected: boolean;
    projectUrl: string;
    onWorkspaceFilter: () => void;
    active: boolean;
    setSubtaskTarget: (id: number | null) => void;
    open: () => void;
    edit: (change: Change) => Promise<boolean>;
    remove: () => void;
}) {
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
    const progress = task.subtasks.reduce((sum, item) => sum + item.progress, 0);
    const workspaceLabel = workspace?.name ?? 'Allgemein';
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
                    Unteraufgabe hinzufügen
                </Item>
                {!board && (
                    <Item
                        onClick={() => {
                            focusInput.current = 'description';
                            setEditingDescription(true);
                        }}
                    >
                        <TextAlignStart />
                        {task.description?.trim() ? 'Beschreibung bearbeiten' : 'Beschreibung hinzufügen'}
                    </Item>
                )}
                {!!task.subtasks.length && (
                    <Item onClick={() => router.visit(projectUrl)}>
                        <SquareArrowOutUpRight />
                        Als Projekt öffnen
                    </Item>
                )}
                <Item onClick={open}>Bearbeiten</Item>
                <Separator />
                {(Object.keys(statuses) as Task['status'][]).map((status) => (
                    <Item key={status} disabled={locked && status === 'completed'} onClick={() => edit({ status })}>
                        {statuses[status]}
                        {task.status === status && <Check />}
                    </Item>
                ))}
                <Separator />
                <Item variant="destructive" onClick={remove}>
                    Löschen
                </Item>
            </>
        );
    }

    return (
        <ContextMenu>
            <ContextMenuTrigger
                render={<article />}
                className={`group ${board ? 'rounded-lg border bg-background px-2 py-3 shadow-xs' : 'border-b px-2 py-5'} border-neutral-300 dark:border-neutral-700 transition-colors hover:bg-muted/30 ${active ? 'bg-muted/60' : ''}`}
            >
                <div className="flex items-start gap-2">
                    {!board && (
                        <div className="w-5 shrink-0">
                            {task.subtasks.length > 0 && (
                                <button
                                    type="button"
                                    className="-ml-1 grid size-6 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                                    aria-label={expanded ? 'Unteraufgaben einklappen' : 'Unteraufgaben ausklappen'}
                                    aria-expanded={expanded}
                                    aria-controls={`subtasks-${task.id}`}
                                    onClick={() => setExpanded(!expanded)}
                                >
                                    <ChevronRight size={17} className={expanded ? 'rotate-90' : ''} />
                                </button>
                            )}
                        </div>
                    )}
                    <button
                        type="button"
                        aria-label={done ? 'Wieder öffnen' : 'Erledigen'}
                        disabled={locked}
                        title={locked ? blockedMessage : statuses[task.status]}
                        className={`mt-0.5 mr-1 grid size-5 shrink-0 place-items-center overflow-hidden rounded-full border transition-colors disabled:cursor-not-allowed enabled:hover:border-foreground ${done ? 'bg-foreground text-background' : 'border-muted-foreground/50'}`}
                        onClick={() => edit({ status: done ? 'pending' : 'completed' })}
                    >
                        {done && <Check size={14} />}
                    </button>
                    <div className="min-w-0 flex-1">
                        <div
                            className={
                                board
                                    ? 'flex flex-wrap items-center justify-end gap-2'
                                    : 'flex items-start justify-between gap-3'
                            }
                        >
                            <div
                                style={{ minHeight: renameHeight }}
                                className={`relative flex min-w-0 ${board ? 'basis-full' : 'flex-1'} flex-wrap items-baseline gap-x-3 gap-y-1`}
                            >
                                {renameHeight !== undefined ? (
                                    <TaskTitleInput
                                        title={task.title}
                                        label="Aufgabe umbenennen"
                                        className="font-medium"
                                        finish={(title) => {
                                            setRenameHeight(undefined);
                                            if (title !== task.title) edit({ title });
                                        }}
                                    />
                                ) : (
                                    <button
                                        type="button"
                                        className={`min-w-0 wrap-anywhere text-left font-medium ${board ? 'cursor-inherit' : ''} after:absolute after:inset-0 ${done ? 'text-muted-foreground line-through' : ''}`}
                                        onPointerDown={(event) => {
                                            touch.current = event.pointerType === 'touch';
                                            window.clearTimeout(openTimer.current);
                                        }}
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
                            {task.subtasks.length > 0 && (
                                <button
                                    type="button"
                                    aria-expanded={expanded}
                                    aria-controls={`subtasks-${task.id}`}
                                    title={`${count} von ${task.subtasks.length} Unteraufgaben erledigt`}
                                    aria-label={`${count} von ${task.subtasks.length} Unteraufgaben erledigt`}
                                    onClick={() => setExpanded(!expanded)}
                                    className="relative flex h-6 shrink-0 items-center gap-1.5 text-xs text-muted-foreground tabular-nums"
                                >
                                    <span className="h-0.5 w-10 overflow-hidden rounded-full bg-neutral-200 sm:w-16 dark:bg-neutral-700">
                                        <span
                                            className="block h-full rounded-full bg-black transition-[width] motion-reduce:transition-none dark:bg-white"
                                            style={{ width: `${progress / task.subtasks.length}%` }}
                                        />
                                    </span>
                                    {count}/{task.subtasks.length}
                                </button>
                            )}

                            {!!task.subtasks.length && (
                                <Link
                                    href={projectUrl}
                                    draggable={false}
                                    aria-label={`Als Projekt öffnen: ${task.title}`}
                                    title="Als Projekt öffnen"
                                    className="grid size-7 shrink-0 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                    <SquareArrowOutUpRight size={16} />
                                </Link>
                            )}
                            <button
                                type="button"
                                aria-label={
                                    workspace
                                        ? `Nach Workspace ${workspace.name} filtern`
                                        : 'Allgemeine Aufgaben filtern'
                                }
                                aria-pressed={workspaceSelected}
                                title={
                                    workspaceSelected
                                        ? `Filter aufheben: ${workspaceLabel}`
                                        : `Filtern: ${workspaceLabel}`
                                }
                                onClick={onWorkspaceFilter}
                                className={`flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md transition-shadow hover:ring-2 hover:ring-ring/40 focus-visible:ring-2 focus-visible:ring-ring aria-pressed:ring-2 aria-pressed:ring-ring ${colorStyle(workspace?.color).icon}`}
                            >
                                {workspace ? (
                                    <WorkspaceIcon
                                        workspace={workspace}
                                        className="size-4 shrink-0 object-contain text-center leading-4"
                                    />
                                ) : (
                                    <Globe aria-hidden="true" size={16} />
                                )}
                            </button>

                            <DropdownMenu>
                                <DropdownMenuTrigger
                                    render={
                                        <Button
                                            type="button"
                                            aria-label="Aufgabenmenü"
                                            variant="ghost"
                                            size="icon"
                                            className="-my-2 -mr-2 size-10 shrink-0 md:hidden pointer-coarse:md:inline-flex"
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
                        <TaskMetadata task={task} board={board} />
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
