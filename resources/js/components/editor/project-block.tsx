import { Link } from '@inertiajs/react';
import { CalendarDays, ExternalLink, FolderKanban, LockKeyhole, Settings2 } from 'lucide-react';
import { createPlatePlugin, PlateElement, type PlateElementProps, useReadOnly } from 'platejs/react';
import { lazy, Suspense, useContext, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { completionLocked, projectSchedule } from '@/components/tasks/projectTasks';
import { SubtaskColor } from '@/components/tasks/SubtaskColor';
import type { Task } from '@/components/tasks/tasks';
import type { TaskStore } from '@/components/tasks/useTasks';
import { Button } from '@/components/ui/button';
import { useFormatters } from '@/i18n';
import { project } from '@/routes/tasks';
import { BlockSettingsContext } from './block-settings-context';
import { useProjectBlocks } from './project-block-data';

const GanttTimeline = lazy(() =>
    import('@/components/views/gantt/GanttTimeline').then((module) => ({ default: module.GanttTimeline })),
);

function Schedule({ task }: { task: Task }) {
    const { t: tEditor } = useTranslation('editor');
    const { tasks, missing } = useMemo(() => projectSchedule(task.subtasks), [task.subtasks]);
    return (
        <>
            {tasks.length > 0 && (
                <Suspense fallback={<div className="h-20 animate-pulse bg-muted" />}>
                    <GanttTimeline project tasks={tasks} settings={{ initial_position: 'start' }} />
                </Suspense>
            )}
            {missing.length > 0 && (
                <p className="text-xs text-muted-foreground">{tEditor('incompleteDates', { count: missing.length })}</p>
            )}
        </>
    );
}

function Overview({ task }: { task: Task }) {
    const { shortDate, percent: formatPercent } = useFormatters();
    const { t: tEditor } = useTranslation('editor');

    const items = task.subtasks;
    const percent = Math.round(items.reduce((sum, item) => sum + item.progress, 0) / items.length);
    return (
        <>
            <div className="flex items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full bg-foreground" style={{ width: `${percent}%` }} />
                </div>
                <span className="text-sm tabular-nums">{formatPercent(percent / 100)}</span>
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
                <span>
                    {tEditor('progress', { count: items.length, done: items.filter((item) => item.completed).length })}
                </span>
                {task.due_date && (
                    <span className="flex items-center gap-1">
                        <CalendarDays className="size-4" />
                        {shortDate(new Date(`${task.due_date}T12:00:00`))}
                    </span>
                )}
            </div>
        </>
    );
}

function Checklist({ task, store, readOnly }: { task: Task; store: TaskStore; readOnly: boolean }) {
    const { t: tEditor } = useTranslation('editor');

    return (
        <ul className="space-y-2">
            {task.subtasks.map((item) => (
                <li key={item.id}>
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            className="size-4 shrink-0 accent-foreground"
                            checked={item.completed}
                            disabled={readOnly || !!store.busy || completionLocked(item)}
                            onChange={() =>
                                store.edit(task.id, {
                                    subtask: { action: 'update', id: item.id, fields: { completed: !item.completed } },
                                })
                            }
                        />
                        <SubtaskColor color={item.color} />
                        <span className={item.completed ? 'text-muted-foreground line-through' : ''}>{item.title}</span>
                        {completionLocked(item) && (
                            <span title={tEditor('unmetDependencies')}>
                                <LockKeyhole
                                    aria-label={tEditor('unmetDependencies')}
                                    className="size-3.5 text-muted-foreground"
                                />
                            </span>
                        )}
                        {!item.completed && item.progress > 0 && (
                            <span className="ml-auto whitespace-nowrap text-xs text-muted-foreground">
                                {item.progress} %
                            </span>
                        )}
                    </label>
                </li>
            ))}
        </ul>
    );
}

function ProjectBlock(props: PlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const store = useProjectBlocks();
    const readOnly = useReadOnly();
    const selectBlock = useContext(BlockSettingsContext);
    const { projectId, view } = props.element;
    const task = store?.tasks.find((task) => task.id === projectId && task.subtasks.length);
    function settings() {
        const path = props.editor.api.findPath(props.element);
        if (path) props.editor.tf.select(path);
        selectBlock(props.element);
    }
    return (
        <PlateElement {...props} className="my-3">
            <div
                contentEditable={false}
                className="min-w-0 space-y-3 rounded-xl border border-neutral-300 p-4 dark:border-neutral-700"
            >
                <div className="flex items-center gap-2">
                    <FolderKanban className="size-5 shrink-0" />
                    {task ? (
                        <>
                            <strong className="min-w-0 flex-1 truncate font-medium">{task.title}</strong>
                            <Link
                                href={project.url(task.id)}
                                draggable={false}
                                aria-label={tEditor('openProject')}
                                className="rounded-md p-1.5 hover:bg-muted"
                            >
                                <ExternalLink className="size-4" />
                            </Link>
                        </>
                    ) : store?.failed ? (
                        <Button variant="ghost" onClick={store.retry}>
                            {tEditor('reload')}
                        </Button>
                    ) : !projectId && !readOnly ? (
                        <Button variant="ghost" onMouseDown={(event) => event.preventDefault()} onClick={settings}>
                            {tEditor('selectProject')}
                        </Button>
                    ) : (
                        <span className="text-sm text-muted-foreground">
                            {store?.loading ? tEditor('loadingProject') : tEditor('privateProjectUnavailable')}
                        </span>
                    )}
                    {!readOnly && !!projectId && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="ml-auto"
                            aria-label={tEditor('projectSettings')}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={settings}
                        >
                            <Settings2 />
                        </Button>
                    )}
                </div>
                {task &&
                    store &&
                    (view === 'gantt' ? (
                        <Schedule task={task} />
                    ) : view === 'subtasks' ? (
                        <Checklist task={task} store={store} readOnly={readOnly} />
                    ) : (
                        <Overview task={task} />
                    ))}
            </div>
            {props.children}
        </PlateElement>
    );
}
export const ProjectBlockKit = [
    createPlatePlugin({ key: 'project_block', node: { isElement: true, isVoid: true } }).withComponent(ProjectBlock),
];
