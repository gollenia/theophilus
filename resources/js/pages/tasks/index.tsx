import { Head, router, usePage } from '@inertiajs/react';
import { ListChecks } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyTaskList } from '@/components/tasks/EmptyTaskList';
import { QuickTask } from '@/components/tasks/QuickTask';
import { TaskBoard } from '@/components/tasks/TaskBoard';
import { TaskDetails } from '@/components/tasks/TaskDetails';
import { TaskRow } from '@/components/tasks/TaskRow';
import { TaskToolbar } from '@/components/tasks/TaskToolbar';
import { defaults, parseTaskTab, taskResults } from '@/components/tasks/taskFilters';
import { compareTasks } from '@/components/tasks/taskSorting';
import { type Task, today } from '@/components/tasks/tasks';
import { useTasks } from '@/components/tasks/useTasks';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { useMobileSidebar } from '@/components/workspace/useMobileSidebar';
import { WorkspaceShell, type WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { useFormatters } from '@/i18n';
import { page, project } from '@/routes/tasks';

export default function Tasks({ workspaces }: { workspaces: WorkspaceSummary[] }) {
    const { t: tPlan, i18n } = useTranslation('planning');

    const format = useFormatters();
    const mobile = useMobileSidebar();

    const [subtaskTarget, setSubtaskTarget] = useState<number | null>(null);
    const url = usePage().url;
    const [search, onSearch] = useState(() => new URLSearchParams(url.split('?')[1]).get('q') ?? '');
    const day = today();
    const term = search.trim().toLowerCase();

    const query = new URLSearchParams(url.split('?')[1]);
    const selection = query.get('task');
    const tab = parseTaskTab(query.get('tab'));
    const archived = tab === 'archive';
    const history = archived || tab === 'completed';
    const view = query.get('view') === 'kanban' ? 'kanban' : 'list';
    const board = !history && view === 'kanban';
    const filters = {
        view,
        tab,
        workspace: query.get('workspace') || '',
        tag: query.get('tag') || '',
        status: query.get('status') || '',
    };
    const [archiveTerm, setArchiveTerm] = useState(term);
    const [archivePage, setArchivePage] = useState(1);
    useEffect(() => {
        if (archiveTerm === term) return;
        const timer = setTimeout(() => {
            setArchivePage(1);
            setArchiveTerm(term);
        }, 200);
        return () => clearTimeout(timer);
    }, [term, archiveTerm]);
    const store = useTasks({
        archive: archived
            ? { page: archivePage, q: archiveTerm, tag: filters.tag, workspace: filters.workspace, view }
            : undefined,
    });
    const sort = store.sorting[view];
    useEffect(() => {
        if (archived && !store.loading && !store.failed && archivePage > 1 && !store.tasks.length)
            setArchivePage(archivePage - 1);
    }, [archived, archivePage, store.loading, store.failed, store.tasks.length]);
    function address(id: number | string | null, values = filters) {
        const params = Object.fromEntries(
            Object.entries(values).filter(
                ([field, value]) => value && value !== defaults[field as keyof typeof defaults],
            ),
        );
        return page.url({ query: { ...params, task: id } });
    }
    function set(values: typeof defaults) {
        if (values.tab !== tab || values.workspace !== filters.workspace || values.tag !== filters.tag)
            setArchivePage(1);
        router.replace({
            url: address(values.tab !== tab ? null : selection, values),
            preserveScroll: true,
            preserveState: true,
        });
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
    const filtered = Boolean(term || filters.tag || filters.workspace || filters.status);
    const workspace = Number(filters.workspace) || null;
    const { visible, counts } = archived
        ? { visible: store.tasks, counts: store.archiveCounts }
        : taskResults(store.tasks, filters, day, term);
    if (!archived) visible.sort(compareTasks(view, history ? 'completed' : sort, i18n.language));
    function renderTask(t: Task) {
        return (
            <TaskRow
                key={t.id}
                projectUrl={project.url(t.id, {
                    query: { ...Object.fromEntries(query), task: null, q: search || null },
                })}
                archived={archived}
                onArchive={async () => {
                    if ((await store.moveArchive(t.id, !archived)) && task?.id === t.id) close();
                }}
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
    const groups = new Map<string, Task[]>();
    if (history)
        for (const item of visible) {
            const date = item.completed_at ? format.date(new Date(item.completed_at)) : tPlan('completionUnknown');
            if (!groups.has(date)) groups.set(date, []);
            groups.get(date)?.push(item);
        }
    function turnPage(page: number) {
        if (selection) close();
        setArchivePage(page);
        document.getElementById('task-list-heading')?.scrollIntoView({ block: 'start' });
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
            <Tabs
                value={tab}
                onValueChange={(value) => {
                    if (typeof value === 'string') set({ ...filters, tab: parseTaskTab(value), status: '' });
                }}
                id="task-list-heading"
                className={`mx-auto w-full min-w-0 gap-0 ${board ? 'max-w-screen-2xl' : 'max-w-4xl'} flex-col px-4 py-3 max-md:pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-8 md:py-10`}
            >
                <TaskToolbar
                    counts={store.loading || store.failed ? undefined : counts}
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
                <TabsContent value={tab} className="min-w-0 text-[length:inherit]">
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
                            {history ? (
                                Array.from(groups, ([date, items]) => (
                                    <section key={date}>
                                        <h2 className="mt-6 mb-2 text-sm font-medium text-muted-foreground">{date}</h2>
                                        {items.map(renderTask)}
                                    </section>
                                ))
                            ) : sort === 'manual' ? (
                                <TaskBoard tasks={visible} renderTask={renderTask} store={store} />
                            ) : (
                                visible.map((t) => renderTask(t))
                            )}
                            {!visible.length &&
                                (filtered || history ? (
                                    <div className="flex flex-col items-center gap-3 py-12 text-sm text-muted-foreground">
                                        <ListChecks size={28} />
                                        {filtered ? tPlan('noResults') : tPlan(archived ? 'archiveEmpty' : 'empty')}
                                    </div>
                                ) : (
                                    <EmptyTaskList />
                                ))}
                            {archived && (archivePage > 1 || store.hasMore) && (
                                <nav
                                    className="flex items-center justify-center gap-3 py-5 text-sm"
                                    aria-label={tPlan('archive')}
                                >
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={archivePage === 1}
                                        onClick={() => turnPage(archivePage - 1)}
                                    >
                                        {tPlan('archivePrevious')}
                                    </Button>
                                    <span>{tPlan('archivePage', { page: format.number(archivePage) })}</span>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={!store.hasMore}
                                        onClick={() => turnPage(archivePage + 1)}
                                    >
                                        {tPlan('archiveNext')}
                                    </Button>
                                </nav>
                            )}
                            {!mobile && !history && <QuickTask workspace={workspace} store={store} open={open} />}
                        </>
                    )}
                </TabsContent>
                {store.busy > 0 && (
                    <span
                        role="status"
                        className="fixed bottom-4 left-1/2 z-50 rounded-full border bg-background px-3 py-1 text-xs shadow"
                    >
                        {tPlan('saving')}
                    </span>
                )}
            </Tabs>
        </WorkspaceShell>
    );
}
