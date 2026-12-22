import { Head, router, usePage } from '@inertiajs/react';
import { ListChecks } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QuickTask } from '@/components/tasks/QuickTask';
import { TaskBoard } from '@/components/tasks/TaskBoard';
import { TaskDetails } from '@/components/tasks/TaskDetails';
import { TaskRow } from '@/components/tasks/TaskRow';
import { TaskToolbar } from '@/components/tasks/TaskToolbar';
import { defaults, matches, parseTaskTab } from '@/components/tasks/taskFilters';
import { compareTasks } from '@/components/tasks/taskSorting';
import { type Task, today } from '@/components/tasks/tasks';
import { useTasks } from '@/components/tasks/useTasks';
import { Button } from '@/components/ui/button';
import { useMobileSidebar } from '@/components/workspace/useMobileSidebar';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { page, project } from '@/routes/tasks';

export default function Tasks({ workspaces }: { workspaces: WorkspaceSummary[] }) {
    const { t: tPlan, i18n } = useTranslation('planning');

    const store = useTasks();
    const mobile = useMobileSidebar();

    const [subtaskTarget, setSubtaskTarget] = useState<number | null>(null);
    const url = usePage().url;
    const [search, onSearch] = useState(() => new URLSearchParams(url.split('?')[1]).get('q') ?? '');
    const day = today();
    const term = search.trim().toLowerCase();

    const query = new URLSearchParams(url.split('?')[1]);
    const selection = query.get('task');
    const board = query.get('view') === 'kanban';
    const view = board ? 'kanban' : 'list';
    const sort = store.sorting[view];
    const filters = {
        view,
        tab: parseTaskTab(query.get('tab')),
        workspace: query.get('workspace') || '',
        tag: query.get('tag') || '',
        status: query.get('status') || '',
    };
    function address(id: number | string | null, values = filters) {
        const params = Object.fromEntries(
            Object.entries(values).filter(
                ([field, value]) => value && value !== defaults[field as keyof typeof defaults],
            ),
        );
        return page.url({ query: { ...params, task: id } });
    }
    function set(values: typeof defaults) {
        router.replace({ url: address(selection, values), preserveScroll: true, preserveState: true });
    }
    const listUrl = address(null);
    const task = store.tasks.find((t) => t.id === Number(selection));
    function open(id: number | 'new' | null, replace = false) {
        const options = { url: address(id), preserveState: true, preserveScroll: true };
        if (replace) router.replace(options);
        else router.push(options);
    }
    function close() {
        open(null, true);
    }
    useEffect(() => {
        if (!selection) return;
        function handleEscape(event: KeyboardEvent) {
            if (
                event.key === 'Escape' &&
                !event.defaultPrevented &&
                !document.querySelector('[data-slot="popover-content"],[role="menu"],[role="listbox"]')
            )
                router.replace({ url: listUrl, preserveScroll: true, preserveState: true });
        }
        window.addEventListener('keydown', handleEscape);
        return () => window.removeEventListener('keydown', handleEscape);
    }, [selection, listUrl]);
    const workspace = Number(filters.workspace) || null;
    const visible = store.tasks
        .filter((t) => matches(t, filters, day))
        .filter(
            (t) =>
                !term ||
                [t.title, t.description, ...t.subtasks.map((s) => s.title), ...t.tags.map((tag) => tag.name)].some(
                    (value) => value?.toLowerCase().includes(term),
                ),
        )
        .sort(compareTasks(view, sort, i18n.language));
    function renderTask(t: Task) {
        return (
            <TaskRow
                key={t.id}
                projectUrl={project.url(t.id, {
                    query: { ...Object.fromEntries(query), task: null, q: search || null },
                })}
                mobile={mobile}
                board={board}
                task={t}
                workspace={workspaces.find((w) => w.id === t.workspace_id)}
                workspaceSelected={filters.workspace === String(t.workspace_id ?? 'general')}
                onWorkspaceFilter={() => {
                    const value = String(t.workspace_id ?? 'general');
                    set({ ...filters, workspace: filters.workspace === value ? '' : value });
                }}
                active={(subtaskTarget ?? task?.id) === t.id}
                setSubtaskTarget={setSubtaskTarget}
                open={() => open(t.id, !!selection)}
                edit={(data) => store.edit(t.id, data)}
                remove={() =>
                    store.remove(t.id, () => {
                        if (task?.id === t.id) close();
                    })
                }
            />
        );
    }
    return (
        <WorkspaceShell
            workspaces={workspaces}
            detailPanel={
                selection && !store.loading && !store.failed
                    ? {
                          title: selection === 'new' ? tPlan('newTask') : tPlan('task'),
                          close,
                          content:
                              task || selection === 'new' ? (
                                  <TaskDetails
                                      key={selection}
                                      existing={task}
                                      store={store}
                                      workspaces={workspaces}
                                      workspace={workspace}
                                      close={close}
                                      created={(id) => open(id, true)}
                                  />
                              ) : (
                                  <p>{tPlan('taskUnavailable')}</p>
                              ),
                      }
                    : undefined
            }
        >
            <Head title={tPlan('myTasks')} />
            <div
                className={`mx-auto flex ${board ? 'max-w-screen-2xl' : 'max-w-4xl'} flex-col px-4 py-3 max-md:pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-8 md:py-10`}
            >
                <TaskToolbar
                    mobile={mobile}
                    sort={sort}
                    sortDisabled={store.loading || store.savingSort}
                    onSort={(value) => store.changeSort(view, value)}
                    search={search}
                    onSearch={onSearch}
                    filters={filters}
                    set={set}
                    workspaces={workspaces}
                    tags={store.tags}
                    create={() => open('new')}
                />
                {store.loading ? (
                    <div
                        className="mt-4 h-40 animate-pulse rounded-lg bg-muted"
                        role="status"
                        aria-label={tPlan('tasksLoading')}
                    />
                ) : store.failed ? (
                    <Button onClick={store.retry}>{tPlan('reload')}</Button>
                ) : board ? (
                    <TaskBoard
                        tasks={visible}
                        renderTask={renderTask}
                        store={store}
                        renderCreate={(status) => (
                            <QuickTask workspace={workspace} status={status} store={store} open={open} />
                        )}
                    />
                ) : (
                    <>
                        {sort === 'manual' ? (
                            <TaskBoard tasks={visible} renderTask={renderTask} store={store} />
                        ) : (
                            visible.map((t) => renderTask(t))
                        )}
                        {!visible.length && (
                            <div className="flex flex-col items-center gap-3 py-12 text-sm text-muted-foreground">
                                <ListChecks size={28} />
                                {term ? tPlan('noResults') : tPlan('empty')}
                            </div>
                        )}
                        {!mobile && <QuickTask workspace={workspace} store={store} open={open} />}
                    </>
                )}
                {store.busy > 0 && (
                    <span
                        role="status"
                        className="fixed bottom-4 left-1/2 z-50 rounded-full border bg-background px-3 py-1 text-xs shadow"
                    >
                        {tPlan('saving')}
                    </span>
                )}
            </div>
        </WorkspaceShell>
    );
}
