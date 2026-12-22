import { Head, Link, router, usePage } from '@inertiajs/react';
import { ArrowLeft, CalendarDays, ChartGantt, Columns3, List, Plus, Settings2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AddSubtask, type EditSubtask, ProjectBoard } from '@/components/tasks/ProjectBoard';
import { ProjectGantt } from '@/components/tasks/ProjectGantt';
import { SubtaskDetails } from '@/components/tasks/SubtaskDetails';
import { TaskDetails } from '@/components/tasks/TaskDetails';
import { TaskMetadata } from '@/components/tasks/TaskMetadata';
import type { Subtask, Task } from '@/components/tasks/tasks';
import { useTasks } from '@/components/tasks/useTasks';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { useFormatters } from '@/i18n';
import { page, project } from '@/routes/tasks';

const views = [
    ['list', 'list', List],
    ['kanban', 'kanban', Columns3],
    ['gantt', 'gantt', ChartGantt],
] as const;

export default function ProjectPage(props: { projectId: number; workspaces: WorkspaceSummary[] }) {
    return <Project key={props.projectId} {...props} />;
}

function Project({ projectId, workspaces }: { projectId: number; workspaces: WorkspaceSummary[] }) {
    const { calendarDay, clockTime, percent } = useFormatters();
    const { t: tPlan } = useTranslation('planning');

    const store = useTasks({ projectId });
    const task = store.tasks.find((item) => item.id === projectId);
    const [selection, select] = useState<number | 'settings'>();
    const [creating, add] = useState<Task['status']>();
    const query = new URLSearchParams(usePage().url.split('?')[1]);
    const view = views.find(([key]) => key === query.get('projectView'))?.[0] ?? 'list';
    query.delete('projectView');
    const filters = Object.fromEntries(query);
    const back = page.url({ query: filters });
    const close = () => select(undefined);
    const item = task?.subtasks.find((t) => t.id === selection);
    const open = (subtask: Subtask) => {
        if (typeof subtask.id === 'number') select(subtask.id);
    };
    const edit: EditSubtask = (subtask, fields) =>
        store.edit(projectId, { subtask: { action: 'update', id: subtask.id, fields } });
    const workspace = workspaces.find((w) => w.id === task?.workspace_id);
    const done = task?.subtasks.filter((t) => t.completed).length ?? 0;
    const total = task?.subtasks.length ?? 0;
    const progress = total
        ? Math.round((task?.subtasks.reduce((sum, t) => sum + t.progress, 0) ?? 0) / total)
        : task?.status === 'completed'
          ? 100
          : 0;

    return (
        <WorkspaceShell
            workspaces={workspaces}
            detailPanel={
                task && selection === 'settings'
                    ? {
                          title: tPlan('projectSettings'),
                          close,
                          content: (
                              <TaskDetails
                                  existing={task}
                                  store={store}
                                  workspaces={workspaces}
                                  workspace={task.workspace_id}
                                  created={close}
                                  close={() => router.visit(back)}
                              />
                          ),
                      }
                    : task && item
                      ? {
                            title: tPlan('subtask'),
                            close,
                            content: (
                                <SubtaskDetails
                                    key={item.id}
                                    item={item}
                                    task={task}
                                    edit={edit}
                                    store={store}
                                    close={close}
                                />
                            ),
                        }
                      : undefined
            }
        >
            <Head title={task?.title ?? tPlan('project')} />
            <div className="mx-auto max-w-screen-2xl px-4 pb-20 pt-2 md:px-8 md:py-10">
                <Link
                    href={back}
                    className="mb-6 max-md:mb-2 max-md:min-h-11 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
                >
                    <ArrowLeft size={16} />
                    {tPlan('myTasks')}
                </Link>
                {store.loading ? (
                    <div
                        role="status"
                        aria-label={tPlan('projectLoading')}
                        className="h-48 animate-pulse rounded-lg bg-muted"
                    />
                ) : !task || store.failed ? (
                    <div className="grid justify-items-start gap-3">
                        <p>{tPlan('projectFailed')}</p>
                        <Button onClick={store.retry}>{tPlan('reload')}</Button>
                    </div>
                ) : (
                    <>
                        <header className="space-y-3">
                            <div className="flex items-start justify-between gap-3 max-md:items-center">
                                <h1 className="min-w-0 text-2xl font-semibold wrap-anywhere max-md:text-xl">
                                    {task.title}
                                </h1>
                                <Button
                                    size="icon"
                                    className="max-md:size-11"
                                    variant="ghost"
                                    title={tPlan('projectSettings')}
                                    aria-label={tPlan('projectSettings')}
                                    onClick={() => select('settings')}
                                >
                                    <Settings2 className="max-md:size-5" />
                                </Button>
                            </div>
                            {task.description && (
                                <p className="max-w-prose wrap-anywhere text-sm whitespace-pre-wrap text-muted-foreground">
                                    {task.description}
                                </p>
                            )}
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                                <span className="min-w-0 truncate">{workspace?.name ?? tPlan('general')}</span>
                                <TaskMetadata task={task} board={false} />
                                {task.due_date && (
                                    <span className="ml-auto flex items-center gap-1">
                                        <CalendarDays size={15} />
                                        {calendarDay(task.due_date)} {clockTime(task.due_time)}
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-3 text-sm tabular-nums">
                                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
                                    <div
                                        className="h-full bg-foreground transition-[width]"
                                        style={{ width: `${progress}%` }}
                                    />
                                </div>
                                {percent(progress / 100)}
                            </div>
                            <div className="text-sm text-muted-foreground">
                                {tPlan('progressCount', { done, count: total })}
                            </div>
                        </header>
                        <div className="mt-7 max-md:mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-300 pb-4 dark:border-neutral-700">
                            <ButtonGroup aria-label={tPlan('projectView')} className="max-md:min-w-0 max-md:flex-1">
                                {views.map(([key, label, Icon]) => (
                                    <Button
                                        key={key}
                                        size="sm"
                                        className="max-md:h-11 max-md:flex-1 max-md:px-1 max-md:gap-1"
                                        aria-pressed={key === view}
                                        variant={key === view ? 'default' : 'outline'}
                                        onClick={() =>
                                            router.replace({
                                                url: project.url(projectId, {
                                                    query: { ...filters, projectView: key },
                                                }),
                                                preserveState: true,
                                                preserveScroll: true,
                                            })
                                        }
                                    >
                                        <Icon className="max-[380px]:hidden" />
                                        {tPlan(label)}
                                    </Button>
                                ))}
                            </ButtonGroup>
                            <Button
                                size="sm"
                                className="max-md:size-11 max-md:p-0"
                                aria-label={tPlan('addSubtask')}
                                onClick={() => add('pending')}
                            >
                                <Plus />
                                <span className="hidden md:inline">{tPlan('subtask')}</span>
                            </Button>
                        </div>
                        {creating && (
                            <AddSubtask
                                key={creating}
                                close={() => add(undefined)}
                                save={(title) =>
                                    store.edit(projectId, {
                                        subtask: { action: 'add', id: crypto.randomUUID(), title, status: creating },
                                    })
                                }
                            />
                        )}
                        {view === 'gantt' ? (
                            <ProjectGantt edit={edit} items={task.subtasks} open={open} />
                        ) : (
                            <ProjectBoard
                                items={task.subtasks}
                                edit={edit}
                                open={open}
                                board={view === 'kanban'}
                                add={add}
                            />
                        )}
                        {!total && !creating && view !== 'kanban' && (
                            <Button className="mt-4" variant="ghost" onClick={() => add('pending')}>
                                <Plus />
                                {tPlan('firstSubtask')}
                            </Button>
                        )}
                        {!!store.busy && (
                            <span
                                role="status"
                                className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full border bg-background px-3 py-1 text-xs shadow"
                            >
                                {tPlan('saving')}
                            </span>
                        )}
                    </>
                )}
            </div>
        </WorkspaceShell>
    );
}
