import { ArrowDownWideNarrow, Columns3, List, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceSelect } from '@/components/workspace/WorkspaceSelect';
import { sortLabels, type TaskSort } from './taskSorting';
import { statuses, type Tag, type Task, today } from './tasks';
export const defaults = { view: 'list', tab: 'Alle', workspace: '', status: '', tag: '' };
export function matches(t: Task, f: typeof defaults) {
    return (
        (f.tab === 'Erledigt' ? t.status === 'completed' : f.view === 'kanban' || t.status !== 'completed') &&
        (f.tab !== 'Heute' || (t.due_date && t.due_date <= today())) &&
        (f.tab !== 'Geplant' || t.due_date) &&
        (!f.workspace || String(t.workspace_id ?? 'general') === f.workspace) &&
        (!f.tag || t.tags.some((tag) => String(tag.id) === f.tag)) &&
        (!f.status || t.status === f.status)
    );
}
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
    return (
        <header className="flex flex-col gap-5 border-b border-neutral-300 pb-3 dark:border-neutral-700">
            <div className="flex flex-wrap items-center gap-3">
                <h1 className="mr-auto text-xl font-semibold tracking-tight">Meine Aufgaben</h1>
                <ButtonGroup aria-label="Ansicht" className="shrink-0">
                    <Button
                        size="sm"
                        variant={filters.view === 'list' ? 'default' : 'outline'}
                        aria-pressed={filters.view === 'list'}
                        onClick={() => set({ ...filters, view: 'list' })}
                    >
                        <List /> Liste
                    </Button>
                    <Button
                        size="sm"
                        variant={filters.view === 'kanban' ? 'default' : 'outline'}
                        aria-pressed={filters.view === 'kanban'}
                        onClick={() => set({ ...filters, view: 'kanban' })}
                    >
                        <Columns3 /> Kanban
                    </Button>
                </ButtonGroup>
                <label className="flex items-center gap-1 text-sm">
                    <ArrowDownWideNarrow size={16} />
                    <select
                        className="bg-background py-1"
                        aria-label="Sortierung"
                        value={sort}
                        disabled={sortDisabled}
                        onChange={(event) => onSort(event.target.value as TaskSort)}
                    >
                        {Object.entries(sortLabels).map(([key, label]) => (
                            <option key={key} value={key}>
                                {label}
                            </option>
                        ))}
                    </select>
                </label>
                <Button onClick={create}>
                    <Plus />
                    Neue Aufgabe
                </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm sm:gap-5">
                {['Alle', 'Heute', 'Geplant', 'Erledigt'].map((tab) => (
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
                        {tab}
                    </button>
                ))}
                <div className="relative ml-auto w-[calc(100%-6rem)] sm:w-52">
                    <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                        type="search"
                        aria-label="Aufgaben suchen"
                        placeholder="Aufgaben suchen …"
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
                <Popover>
                    <PopoverTrigger
                        render={
                            <Button
                                className="max-sm:ml-auto"
                                size="sm"
                                variant={filters.status || filters.tag || filters.workspace ? 'secondary' : 'ghost'}
                            />
                        }
                    >
                        <SlidersHorizontal />
                        Filter
                    </PopoverTrigger>
                    <PopoverContent align="end">
                        <PopoverTitle>Filter</PopoverTitle>
                        <div className="grid gap-1">
                            Workspace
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
                                ['tag', 'Tag', tags.map((t) => [String(t.id), t.name])],
                                ['status', 'Status', Object.entries(statuses).filter(([key]) => key !== 'completed')],
                            ] as const
                        ).map(([field, label, options]) =>
                            field === 'status' && filters.tab === 'Erledigt' ? null : (
                                <label className="grid gap-1" key={field}>
                                    {label}
                                    <select
                                        className="rounded-md border bg-background p-2"
                                        value={filters[field]}
                                        onChange={(e) => set({ ...filters, [field]: e.target.value })}
                                    >
                                        <option value="">Alle</option>
                                        {options.map(([id, name]) => (
                                            <option value={id} key={id}>
                                                {name}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            ),
                        )}
                        <Button
                            variant="outline"
                            onClick={() => {
                                onSearch('');
                                set({ ...defaults, view: filters.view, tab: filters.tab });
                            }}
                        >
                            Filter zurücksetzen
                        </Button>
                    </PopoverContent>
                </Popover>
            </div>
        </header>
    );
}
