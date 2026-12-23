import { Circle, CircleCheck, CircleDashed } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
    Kanban,
    KanbanBoard,
    KanbanColumn,
    KanbanColumnContent,
    KanbanItem,
    KanbanOverlay,
} from '@/components/ui/kanban';
import { moveOrder } from './taskSorting';
import { statuses, type Task } from './tasks';
import type { TaskStore } from './useTasks';

type Status = Task['status'];
export const taskStatusIcons = { pending: Circle, in_progress: CircleDashed, completed: CircleCheck };
const columnOrder = Object.keys(statuses) as Status[];

interface Props {
    tasks: Task[];
    renderTask: (task: Task) => ReactNode;
    renderCreate?: (status: Status) => ReactNode;
    store: TaskStore;
    listClassName?: string;
}

export function TaskBoard({ tasks, renderTask, renderCreate, store, listClassName }: Props) {
    const view = renderCreate ? 'kanban' : 'list';
    const manual = store.sorting[view] === 'manual';
    return (
        <SortableTaskBoard
            tasks={tasks}
            renderTask={renderTask}
            renderCreate={renderCreate}
            listClassName={listClassName}
            onMove={(task, status, target, index) => {
                const order = manual ? moveOrder(view, task, target, index) : undefined;
                if (status || order) store.edit(task.id, status ? { status } : {}, order);
            }}
        />
    );
}

export function SortableTaskBoard<T extends { id: number | string; title: string; status: Status }>({
    tasks,
    renderTask,
    renderCreate,
    onMove,
    listClassName,
}: {
    tasks: T[];
    renderTask: (item: T) => ReactNode;
    renderCreate?: Props['renderCreate'];
    listClassName?: string;
    onMove: (item: T, status: Status | undefined, target: T[], index: number) => void;
}) {
    const { t: tPlan } = useTranslation('planning');

    const [preview, setPreview] = useState<Record<string, T[]> | null>(null);
    const original: Record<string, T[]> = renderCreate
        ? { pending: [], in_progress: [], completed: [] }
        : { list: tasks };
    if (renderCreate) for (const task of tasks) original[task.status].push(task);
    const columns = preview ?? original;

    function items(key: string) {
        return (
            <KanbanColumnContent value={key} className={renderCreate ? 'flex-1 gap-3' : `gap-0 ${listClassName ?? ''}`}>
                {columns[key].map((task) => (
                    <KanbanItem
                        key={task.id}
                        value={String(task.id)}
                        dragFromItem
                        aria-label={tPlan('move', { title: task.title })}
                        className="cursor-grab select-none active:cursor-grabbing"
                    >
                        {renderTask(task)}
                    </KanbanItem>
                ))}
                {renderCreate?.(key as Status)}
            </KanbanColumnContent>
        );
    }

    return (
        <Kanban<T>
            value={columns}
            mouseActivationDistance={3}
            getItemValue={(task) => String(task.id)}
            restoreOnCancel
            onValueChange={(next) => {
                // Sortable already previews moves within a column. Only move the card between columns here.
                if (renderCreate && columnOrder.some((key) => next[key].length !== columns[key].length)) {
                    setPreview(next);
                }
            }}
            onDragCancel={() => setPreview(null)}
            onDragEnd={() => setPreview(null)}
            onValueCommit={(_, { activeContainer, activeIndex, overContainer, overIndex, previousValue }) => {
                const task = previousValue[activeContainer][activeIndex];
                if (!task || overIndex < 0) return;
                const changed = activeContainer !== overContainer && Object.hasOwn(statuses, overContainer);
                onMove(task, changed ? (overContainer as Status) : undefined, previousValue[overContainer], overIndex);
            }}
        >
            {renderCreate ? (
                <KanbanBoard className="flex items-stretch overflow-x-auto py-5">
                    {columnOrder.map((status) => {
                        const Icon = taskStatusIcons[status];
                        return (
                            <KanbanColumn
                                key={status}
                                value={status}
                                className="min-h-56 min-w-[min(18rem,92%)] flex-1 rounded-xl bg-muted/60 p-2"
                            >
                                <h2 className="flex items-center gap-2 px-2 py-2 text-sm font-medium">
                                    <Icon size={16} aria-hidden="true" />
                                    {tPlan(statuses[status])}
                                    <span className="ml-auto rounded-full bg-background px-2 text-xs text-muted-foreground tabular-nums">
                                        {columns[status].length}
                                    </span>
                                </h2>
                                {items(status)}
                            </KanbanColumn>
                        );
                    })}
                </KanbanBoard>
            ) : (
                <KanbanColumn value="list">{items('list')}</KanbanColumn>
            )}
            <KanbanOverlay>
                {({ value }) => (
                    <div className="w-64 truncate rounded-lg border border-neutral-300 bg-popover p-3 text-sm font-medium shadow-lg dark:border-neutral-700">
                        {tasks.find((task) => String(task.id) === String(value))?.title}
                    </div>
                )}
            </KanbanOverlay>
        </Kanban>
    );
}
