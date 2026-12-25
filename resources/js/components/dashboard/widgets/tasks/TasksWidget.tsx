import { Link, router } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyTaskList } from '@/components/tasks/EmptyTaskList';
import { projectLocked } from '@/components/tasks/projectTasks';
import { QuickTask } from '@/components/tasks/QuickTask';
import { TaskBoard } from '@/components/tasks/TaskBoard';
import { TaskDueDate } from '@/components/tasks/TaskDueDate';
import { compareTasks } from '@/components/tasks/taskSorting';
import type { Task } from '@/components/tasks/tasks';
import { Button } from '@/components/ui/button';
import { page } from '@/routes/tasks';
import { useDashboardTasks } from './DashboardTasks';

export function TasksWidget({ board }: { board: boolean }) {
    const { t: tPlan, i18n } = useTranslation('planning');

    const { store, workspaceId } = useDashboardTasks();
    const taskUrl = (task: number) =>
        page.url({ query: { workspace: workspaceId, view: board ? 'kanban' : undefined, task } });

    if (store.loading)
        return <p className="animate-pulse p-4 text-sm text-muted-foreground">{tPlan('loadingTasks')}</p>;
    if (store.failed)
        return (
            <div className="p-4 text-sm">
                <p>{tPlan('tasksFailed')}</p>
                <Button className="mt-2" variant="outline" size="sm" onClick={store.retry}>
                    {tPlan('reload')}
                </Button>
            </div>
        );

    const view = board ? 'kanban' : 'list';
    const sort = store.sorting[view];
    const tasks = store.tasks
        .filter(
            (task) =>
                (workspaceId === undefined || task.workspace_id === workspaceId) &&
                (board || task.status !== 'completed'),
        )
        .sort(compareTasks(view, sort, i18n.language));

    function renderTask(task: Task) {
        const done = task.status === 'completed';
        const locked = projectLocked(task);
        return (
            <div
                className={`flex items-center gap-1 ${board ? 'rounded-lg border border-neutral-300 bg-background p-2 shadow-xs dark:border-neutral-700' : ''}`}
            >
                <button
                    type="button"
                    className="group/check grid size-8 shrink-0 place-items-center disabled:cursor-not-allowed"
                    disabled={locked}
                    title={locked ? tPlan('blockedHint') : undefined}
                    aria-label={tPlan(done ? 'reopenNamed' : 'completeNamed', { title: task.title })}
                    onClick={() => store.edit(task.id, { status: done ? 'pending' : 'completed' })}
                >
                    <span
                        className={`grid size-5 place-items-center rounded-full border ${done ? 'border-foreground bg-foreground text-background' : 'border-neutral-300 group-hover/check:border-foreground dark:border-neutral-700'}`}
                    >
                        {done && <Check size={14} />}
                    </span>
                </button>
                <Link
                    href={taskUrl(task.id)}
                    draggable={false}
                    className={`flex min-w-0 flex-1 flex-wrap items-center gap-x-2 py-2 hover:underline ${board ? 'cursor-inherit' : ''}`}
                >
                    <span
                        className={`min-w-0 flex-1 wrap-anywhere ${done ? 'text-muted-foreground line-through' : ''}`}
                    >
                        {task.title}
                    </span>
                    <TaskDueDate task={task} />
                </Link>
            </div>
        );
    }

    function renderCreate(status: Task['status']) {
        return (
            <QuickTask
                workspace={workspaceId ?? null}
                status={status}
                store={store}
                open={(id) => router.visit(taskUrl(id))}
            />
        );
    }

    if (board)
        return (
            <div className="min-w-0 px-3 text-sm">
                <TaskBoard tasks={tasks} renderTask={renderTask} renderCreate={renderCreate} store={store} />
            </div>
        );

    return (
        <div className="flex min-h-0 flex-1 flex-col text-sm">
            <div className="min-h-0 flex-1 overflow-y-auto px-3">
                {tasks.length === 0 && <EmptyTaskList compact />}
                {sort === 'manual' ? (
                    <TaskBoard
                        store={store}
                        renderTask={renderTask}
                        tasks={tasks}
                        listClassName="divide-y divide-neutral-300 dark:divide-neutral-700"
                    />
                ) : (
                    <ul className="divide-y divide-neutral-300 dark:divide-neutral-700">
                        {tasks.map((task) => (
                            <li key={task.id}>{renderTask(task)}</li>
                        ))}
                    </ul>
                )}
            </div>
            <div className="shrink-0 border-t border-neutral-300 px-2 dark:border-neutral-700">
                {renderCreate('pending')}
            </div>
        </div>
    );
}
