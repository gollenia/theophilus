import { ArrowDownWideNarrow, Columns3, List, Plus, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { Input } from '@/components/ui/input';
import { ListFilterPopover } from '@/components/ui/list-filter-popover';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceSelect } from '@/components/workspace/WorkspaceSelect';
import { defaults, taskTabs } from './taskFilters';
import { sortLabels, type TaskSort } from './taskSorting';
import { statuses, type Tag } from './tasks';
export function TaskToolbar({
    sort,
    onSort,
    sortDisabled,
    search,
    onSearch,
    filters,
    set,
    workspaces,
    tags,
    create,
}: {
    sort: TaskSort;
    onSort: (sort: TaskSort) => void;
    sortDisabled: boolean;
    search: string;
    onSearch: (value: string) => void;
    filters: typeof defaults;
    set: (value: typeof defaults) => void;
    workspaces: WorkspaceSummary[];
    tags: Tag[];
    create: () => void;
}) {
    const { t: tPlan } = useTranslation('planning');

    return (
        <header className="flex flex-col gap-5 border-b border-neutral-300 pb-3 dark:border-neutral-700">
            <div className="flex flex-wrap items-center gap-3">
                <h1 className="mr-auto text-xl font-semibold tracking-tight">{tPlan('myTasks')}</h1>
                <ButtonGroup aria-label={tPlan('view')} className="shrink-0">
                    <Button
                        size="sm"
                        variant={filters.view === 'list' ? 'default' : 'outline'}
                        aria-pressed={filters.view === 'list'}
                        onClick={() => set({ ...filters, view: 'list' })}
                    >
                        <List /> {tPlan('list')}
                    </Button>
                    <Button
                        size="sm"
                        variant={filters.view === 'kanban' ? 'default' : 'outline'}
                        aria-pressed={filters.view === 'kanban'}
                        onClick={() => set({ ...filters, view: 'kanban' })}
                    >
                        <Columns3 /> {tPlan('kanban')}
                    </Button>
                </ButtonGroup>
                <label className="flex items-center gap-1 text-sm">
                    <ArrowDownWideNarrow size={16} />
                    <select
                        className="bg-background py-1"
                        aria-label={tPlan('sort')}
                        value={sort}
                        disabled={sortDisabled}
                        onChange={(event) => onSort(event.target.value as TaskSort)}
                    >
                        {Object.entries(sortLabels).map(([key, label]) => (
                            <option key={key} value={key}>
                                {tPlan(label)}
                            </option>
                        ))}
                    </select>
                </label>
                <Button onClick={create}>
                    <Plus />
                    {tPlan('newTask')}
                </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm sm:gap-5">
                {taskTabs.map((tab) => (
                    <button
                        type="button"
                        key={tab}
                        aria-pressed={tab === filters.tab}
                        className={
                            tab === filters.tab
                                ? 'font-semibold underline underline-offset-8'
                                : 'text-muted-foreground hover:text-foreground'
                        }
                        onClick={() => set({ ...filters, tab, status: '' })}
                    >
                        {tPlan(tab)}
                    </button>
                ))}
                <div className="relative ml-auto w-[calc(100%-6rem)] sm:w-52">
                    <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                        type="search"
                        aria-label={tPlan('searchTasks')}
                        placeholder={tPlan('searchPlaceholder')}
                        className="h-8 border-neutral-300 pl-8 dark:border-neutral-700"
                        value={search}
                        onChange={(event) => onSearch(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Escape' && search) {
                                event.stopPropagation();
                                onSearch('');
                            }
                        }}
                    />
                </div>
                <ListFilterPopover
                    active={!!(filters.status || filters.tag || filters.workspace)}
                    onReset={() => {
                        onSearch('');
                        set({ ...defaults, view: filters.view, tab: filters.tab });
                    }}
                >
                    <div className="grid gap-1">
                        {tPlan('workspace')}
                        <WorkspaceSelect
                            className="w-full"
                            workspaces={workspaces}
                            value={filters.workspace || 'all'}
                            includeAll
                            includeGeneral
                            onChange={(workspace) =>
                                set({ ...filters, workspace: workspace === 'all' ? '' : workspace })
                            }
                        />
                    </div>
                    {(
                        [
                            ['tag', tPlan('tag'), tags.map((t) => [String(t.id), t.name])],
                            [
                                'status',
                                tPlan('status'),
                                Object.entries(statuses)
                                    .map(([id, key]) => [id, tPlan(key)])
                                    .filter(([key]) => key !== 'completed'),
                            ],
                        ] as const
                    ).map(([field, label, options]) =>
                        field === 'status' && filters.tab === 'completed' ? null : (
                            <label className="grid gap-1" key={field}>
                                {label}
                                <select
                                    className="rounded-md border bg-background p-2"
                                    value={filters[field]}
                                    onChange={(e) => set({ ...filters, [field]: e.target.value })}
                                >
                                    <option value="">{tPlan('all')}</option>
                                    {options.map(([id, name]) => (
                                        <option value={id} key={id}>
                                            {name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        ),
                    )}
                </ListFilterPopover>
            </div>
        </header>
    );
}
