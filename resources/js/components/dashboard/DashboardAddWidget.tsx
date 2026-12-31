import { Check, Plus, Search, SearchX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { Widget } from './dashboardTypes';
import { widgetCatalog } from './widgets/catalog';

type WidgetType = Widget['type'];

export function AddWidget({
    personal,
    hasTasksWidget,
    hasTaskBoard,
    hasArticles,
    hasCollections,
    hasLocations,
    onChoice,
    optionsStatus,
    onAdd,
}: {
    personal: boolean;
    hasTasksWidget: boolean;
    hasTaskBoard: boolean;
    hasArticles: boolean;
    hasCollections: boolean;
    hasLocations: boolean;
    onChoice: (type: WidgetType | null) => void;
    optionsStatus: 'loading' | 'failed' | null;
    onAdd: (type: WidgetType) => void;
}) {
    const { t: tDash } = useTranslation('dashboard');

    const { t } = useTranslation('planning');
    const { t: collections } = useTranslation('collections');
    const catalog = widgetCatalog(t, collections, tDash);
    const types = Object.keys(catalog) as WidgetType[];
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState<WidgetType | null>(null);
    const search = useRef<HTMLInputElement>(null);
    const filter = query.trim().toLowerCase();
    const matches = types.filter((type) => {
        if (type === 'task_kanban' && (personal || hasTaskBoard)) return false;
        if (type === 'tasks' && hasTasksWidget) return false;
        if (type === 'workspaces' && !personal) return false;
        const { label, description } = catalog[type];
        return [label, description, type].some((text) => text.toLowerCase().includes(filter));
    });
    const active = selected && matches.includes(selected) ? selected : matches[0];
    const choice = active && catalog[active];
    useEffect(() => {
        onChoice(open ? (active ?? null) : null);
        return () => onChoice(null);
    }, [active, open, onChoice]);
    const reason =
        optionsStatus === 'loading'
            ? tDash('loadingData')
            : optionsStatus === 'failed'
              ? tDash('previewFailed')
              : active === 'map' && !hasLocations
                ? tDash('createLocation')
                : active === 'article' && !hasArticles
                  ? tDash('noDocuments')
                  : (active === 'collection_table' || active === 'metric' || active === 'chart') && !hasCollections
                    ? tDash('noCollections')
                    : null;

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (next) {
                    setQuery('');
                    setSelected(null);
                }
                setOpen(next);
            }}
        >
            <DialogTrigger
                render={
                    <Button type="button" variant="outline">
                        <Plus /> {tDash('addWidget')}
                    </Button>
                }
            />
            <DialogContent
                initialFocus={search}
                className="flex h-[min(38rem,90dvh)] flex-col gap-4 overflow-hidden p-4 sm:h-[min(44rem,90dvh)] sm:max-w-3xl sm:p-6"
            >
                <DialogHeader className="pr-8">
                    <DialogTitle>{tDash('newWidget')}</DialogTitle>
                    <DialogDescription>{tDash('pickPreview')}</DialogDescription>
                </DialogHeader>
                <div className="relative">
                    <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                        ref={search}
                        type="search"
                        aria-label={tDash('searchWidgets')}
                        placeholder={tDash('searchHint')}
                        value={query}
                        className="pl-9"
                        onChange={(event) => {
                            setQuery(event.currentTarget.value);
                            setSelected(null);
                        }}
                    />
                </div>
                {choice ? (
                    <div className="grid min-h-0 flex-1 grid-rows-[2fr_3fr] gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:grid-rows-1 sm:gap-5">
                        <fieldset
                            aria-label={tDash('widgets')}
                            className="min-h-0 space-y-1 overflow-y-auto p-1"
                            key={filter}
                        >
                            {matches.map((type) => {
                                const { icon: Icon, label } = catalog[type];
                                return (
                                    <button
                                        type="button"
                                        key={type}
                                        aria-pressed={type === active}
                                        onClick={() => setSelected(type)}
                                        className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-sky-500/10 aria-pressed:font-medium aria-pressed:text-sky-800 dark:aria-pressed:text-sky-300"
                                    >
                                        <Icon aria-hidden="true" className="size-4 shrink-0" />
                                        <span className="min-w-0 flex-1">{label}</span>
                                        {type === active && <Check aria-hidden="true" className="size-4 shrink-0" />}
                                    </button>
                                );
                            })}
                        </fieldset>
                        <section
                            aria-label={tDash('preview')}
                            aria-live="polite"
                            className="flex min-h-0 flex-col overflow-y-auto rounded-xl border border-border bg-muted/40"
                        >
                            <div
                                aria-hidden="true"
                                className="flex flex-1 items-center justify-center bg-[radial-gradient(var(--border)_1px,transparent_1px)] bg-size-[14px_14px] p-3 sm:p-6"
                            >
                                <div className="w-full max-w-72 rounded-lg border border-border bg-card p-4 text-xs leading-relaxed text-card-foreground shadow-sm">
                                    {choice.preview}
                                </div>
                            </div>
                            <div className="space-y-1 border-t border-border bg-popover p-3 sm:p-5">
                                <h3 className="font-semibold">{choice.label}</h3>
                                <p className="text-sm text-muted-foreground">{choice.description}</p>
                                {reason && (
                                    <p
                                        className={
                                            optionsStatus === 'loading'
                                                ? 'text-sm text-muted-foreground'
                                                : 'text-sm text-destructive'
                                        }
                                    >
                                        {reason}
                                    </p>
                                )}
                            </div>
                        </section>
                    </div>
                ) : (
                    <div
                        role="status"
                        className="flex flex-1 flex-col items-center justify-center gap-3 text-muted-foreground"
                    >
                        <SearchX aria-hidden="true" className="size-7" />
                        {tDash('noMatches')}
                        <Button
                            variant="outline"
                            type="button"
                            onClick={() => {
                                setQuery('');
                                search.current?.focus();
                            }}
                        >
                            {tDash('reset')}
                        </Button>
                    </div>
                )}
                <DialogFooter className="flex-row justify-end border-t border-border pt-4">
                    <DialogClose
                        render={
                            <Button variant="outline" type="button">
                                {tDash('cancel')}
                            </Button>
                        }
                    />
                    <Button
                        type="button"
                        disabled={!active || !!reason}
                        onClick={() => {
                            if (!active || reason) return;
                            setOpen(false);
                            onAdd(active);
                        }}
                    >
                        <Plus /> {tDash('add')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
