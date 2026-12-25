import {
    Archive,
    ArrowDownWideNarrow,
    Columns3,
    Ellipsis,
    List,
    ListChecks,
    Plus,
    Search,
    Tags,
    X,
} from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { TagBadge } from '@/components/tags/TagBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { ListFilterPopover } from '@/components/ui/list-filter-popover';
import { TabsList, TabsTrigger } from '@/components/ui/tabs';
import { OptionCombobox } from '@/components/workspace/PagePicker';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { WorkspaceSelect } from '@/components/workspace/WorkspaceSelect';
import { useFormatters } from '@/i18n';
import { taskStatusIcons } from './TaskBoard';
import { defaults, type TaskCounts, taskTabs } from './taskFilters';
import { sortLabels, type TaskSort } from './taskSorting';
import { statuses, type Tag } from './tasks';

const views = [
    ['list', List],
    ['kanban', Columns3],
] as const;

export function TaskToolbar({
    counts,
    mobile,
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
    counts?: TaskCounts;
    mobile: boolean;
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

    const format = useFormatters();
    const archived = filters.tab === 'archive';
    const history = archived || filters.tab === 'completed';
    const archiveItem = (
        <DropdownMenuItem onClick={() => set({ ...filters, tab: archived ? 'all' : 'archive', status: '' })}>
            {archived ? <ListChecks /> : <Archive />}
            {tPlan(archived ? 'myTasks' : 'archive')}
        </DropdownMenuItem>
    );
    const [searchOpen, setSearchOpen] = useState(Boolean(search));
    const input = useRef<HTMLInputElement>(null);
    const tabStrip = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const strip = tabStrip.current;
        const active = strip?.querySelector<HTMLElement>(`[data-task-tab="${filters.tab}"]`);
        if (!strip || !active) return;
        function reveal() {
            if (!strip || !active) return;
            const left = active.offsetLeft;
            const right = left + active.offsetWidth;
            if (left < strip.scrollLeft) strip.scrollLeft = left;
            else if (right > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = right - strip.clientWidth;
        }
        reveal();
        const observer = new ResizeObserver(reveal);
        observer.observe(strip);
        observer.observe(active.parentElement ?? active);
        return () => observer.disconnect();
    }, [filters.tab]);
    const pickerProps = { className: 'max-md:h-11', searchPlaceholder: tPlan('search') };
    const filter = (
        <ListFilterPopover
            compact={mobile}
            active={!!(filters.status || filters.tag || filters.workspace)}
            onReset={() => {
                onSearch('');
                set({ ...defaults, view: filters.view, tab: filters.tab });
            }}
        >
            <div className="grid gap-1">
                {tPlan('workspace')}
                <WorkspaceSelect
                    {...pickerProps}
                    label={tPlan('workspace')}
                    workspaces={workspaces}
                    value={filters.workspace || 'all'}
                    includeAll
                    includeGeneral
                    onChange={(workspace) => set({ ...filters, workspace: workspace === 'all' ? '' : workspace })}
                />
            </div>
            <div className="grid min-w-0 gap-1">
                {tPlan('tag')}
                <OptionCombobox
                    {...pickerProps}
                    label={tPlan('tag')}
                    value={filters.tag || 'all'}
                    options={[
                        { value: 'all', label: tPlan('all'), icon: <Tags aria-hidden /> },
                        ...tags.map((tag) => ({
                            value: String(tag.id),
                            label: tag.name,
                            display: <TagBadge tag={tag} />,
                        })),
                    ]}
                    onChange={(tag) => set({ ...filters, tag: tag === 'all' ? '' : tag })}
                />
            </div>
            {!history && (
                <div className="grid gap-1">
                    {tPlan('status')}
                    <OptionCombobox
                        {...pickerProps}
                        label={tPlan('status')}
                        value={filters.status || 'all'}
                        options={[
                            { value: 'all', label: tPlan('all'), icon: <ListChecks aria-hidden /> },
                            ...(['pending', 'in_progress'] as const).map((value) => {
                                const Icon = taskStatusIcons[value];
                                return { value, label: tPlan(statuses[value]), icon: <Icon aria-hidden /> };
                            }),
                        ]}
                        onChange={(status) => set({ ...filters, status: status === 'all' ? '' : status })}
                    />
                </div>
            )}
        </ListFilterPopover>
    );
    const searchField = (
        <div className="relative md:ml-auto md:w-52">
            <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
                type="search"
                maxLength={255}
                ref={input}
                aria-label={tPlan('searchTasks')}
                placeholder={tPlan('searchPlaceholder')}
                className="h-11 md:h-8 border-neutral-300 pl-8 dark:border-neutral-700"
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
    );
    return (
        <header className="flex flex-col gap-1 md:gap-5 md:border-b md:border-neutral-300 md:pb-3 dark:md:border-neutral-700">
            <div className="flex items-center md:flex-wrap md:gap-3">
                <h1 className="mr-auto min-w-0 text-xl font-semibold tracking-tight">
                    {tPlan(archived ? 'archive' : 'myTasks')}
                </h1>
                {mobile ? (
                    <>
                        <Button
                            size="icon"
                            className="size-11"
                            variant="ghost"
                            aria-expanded={searchOpen}
                            aria-label={tPlan('searchTasks')}
                            onClick={() => {
                                if (searchOpen) onSearch('');
                                flushSync(() => setSearchOpen(!searchOpen));
                                if (!searchOpen) input.current?.focus();
                            }}
                        >
                            {searchOpen ? <X className="size-5" /> : <Search className="size-5" />}
                        </Button>
                        {filter}
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                render={
                                    <Button
                                        size="icon"
                                        className="-mr-2 size-11"
                                        variant="ghost"
                                        aria-label={tPlan('menu')}
                                    />
                                }
                            >
                                <Ellipsis className="size-5" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56 [&_[role=menuitemradio]]:min-h-11">
                                {!history && (
                                    <>
                                        <DropdownMenuRadioGroup
                                            value={filters.view}
                                            onValueChange={(view) => set({ ...filters, view })}
                                        >
                                            <DropdownMenuLabel>{tPlan('view')}</DropdownMenuLabel>
                                            {views.map(([view, Icon]) => (
                                                <DropdownMenuRadioItem key={view} value={view}>
                                                    <Icon /> {tPlan(view)}
                                                </DropdownMenuRadioItem>
                                            ))}
                                        </DropdownMenuRadioGroup>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuRadioGroup
                                            value={sort}
                                            onValueChange={(value) => onSort(value as TaskSort)}
                                        >
                                            <DropdownMenuLabel>{tPlan('sort')}</DropdownMenuLabel>
                                            {Object.entries(sortLabels).map(([key, label]) => (
                                                <DropdownMenuRadioItem key={key} value={key} disabled={sortDisabled}>
                                                    {tPlan(label)}
                                                </DropdownMenuRadioItem>
                                            ))}
                                        </DropdownMenuRadioGroup>
                                        <DropdownMenuSeparator />
                                    </>
                                )}
                                {archiveItem}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </>
                ) : (
                    <>
                        {!history && (
                            <>
                                <ButtonGroup aria-label={tPlan('view')} className="shrink-0">
                                    {views.map(([view, Icon]) => (
                                        <Button
                                            key={view}
                                            size="sm"
                                            variant={filters.view === view ? 'default' : 'outline'}
                                            aria-pressed={filters.view === view}
                                            onClick={() => set({ ...filters, view })}
                                        >
                                            <Icon /> {tPlan(view)}
                                        </Button>
                                    ))}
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
                            </>
                        )}
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                render={<Button size="icon" variant="ghost" aria-label={tPlan('menu')} />}
                            >
                                <Ellipsis />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">{archiveItem}</DropdownMenuContent>
                        </DropdownMenu>
                    </>
                )}
                {!archived && (
                    <Button
                        onClick={create}
                        className="max-md:fixed max-md:right-4 max-md:bottom-[calc(1rem+env(safe-area-inset-bottom))] max-md:z-20 max-md:h-12 max-md:rounded-full max-md:px-5 max-md:shadow-md"
                    >
                        <Plus />
                        {tPlan('newTask')}
                    </Button>
                )}
            </div>
            {mobile && searchOpen && searchField}
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                <div ref={tabStrip} className="relative min-w-0 max-w-full overflow-x-auto py-1 [scrollbar-width:none]">
                    <TabsList
                        variant="line"
                        aria-label={tPlan('myTasks')}
                        className="gap-0 max-md:group-data-horizontal/tabs:h-12"
                    >
                        {(archived ? [...taskTabs, 'archive' as const] : taskTabs).map((value) => {
                            const count = counts?.[value];
                            return (
                                <TabsTrigger
                                    key={value}
                                    data-task-tab={value}
                                    value={value}
                                    className="flex-none gap-1 px-1 md:gap-1.5 md:px-2"
                                >
                                    {tPlan(value)}
                                    {count !== undefined && (
                                        <Badge
                                            radius="full"
                                            size="sm"
                                            variant="secondary"
                                            className="tabular-nums text-xs"
                                        >
                                            {format.number(count)}
                                        </Badge>
                                    )}
                                </TabsTrigger>
                            );
                        })}
                    </TabsList>
                </div>
                {!mobile && (
                    <>
                        {searchField}
                        {filter}
                    </>
                )}
            </div>
        </header>
    );
}
