import { redo, redoDepth, undo, undoDepth } from '@codemirror/commands';
import type { EditorView } from '@codemirror/view';
import {
    DndContext,
    DragOverlay,
    PointerSensor,
    pointerWithin,
    useDraggable,
    useDroppable,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import { ArrowLeft, ArrowRight, ChevronDown, GripVertical, Plus, Redo2, TriangleAlert, Undo2, X } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { type Arrangement, occurrence, type Part, scanSong } from './music-arrangement';
import { setArrangement, songState } from './music-history';

function color(p: Part) {
    if (p.start < 0) return 'border-dashed border-red-500 bg-background text-red-700 dark:text-red-300';
    switch (p.kind) {
        case 'verse':
            return 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200';
        case 'chorus':
            return 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200';
        case 'bridge':
            return 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-200';
        case 'intro':
        case 'outro':
            return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-200';
        case 'solo':
            return 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200';
        default:
            return 'bg-muted text-foreground';
    }
}

function Pill({
    id,
    part,
    label,
    children,
    disabled,
    add,
}: {
    id: string;
    part: Part;
    label: string;
    children?: ReactNode;
    disabled: boolean;
    add?: () => void;
}) {
    const drag = useDraggable({ id, disabled });
    const drop = useDroppable({ id, disabled: !!add });
    const cls =
        'flex min-h-8 max-w-full items-center gap-1 rounded-full border border-transparent px-2.5 text-sm font-medium ' +
        color(part);
    return (
        <div
            ref={drop.setNodeRef}
            className={`max-w-full rounded-full ${drop.isOver ? 'ring-2 ring-ring' : ''} ${drag.isDragging ? 'opacity-40' : ''}`}
        >
            {add ? (
                <Button
                    type="button"
                    ref={drag.setNodeRef}
                    variant="ghost"
                    size="sm"
                    className={`${cls} touch-none cursor-grab hover:brightness-95`}
                    disabled={disabled}
                    onClick={add}
                    {...drag.listeners}
                >
                    <Plus className="size-3.5" />
                    <span className="truncate">{label}</span>
                </Button>
            ) : (
                <div className={cls} ref={drag.setNodeRef}>
                    <span aria-hidden className="flex min-h-8 cursor-grab touch-none items-center" {...drag.listeners}>
                        <GripVertical className="size-4" />
                    </span>
                    {part.start < 0 && <TriangleAlert className="size-4 shrink-0" />}
                    {children}
                </div>
            )}
        </div>
    );
}

function End({ empty }: { empty: boolean }) {
    const { t } = useTranslation('editor');
    const drop = useDroppable({ id: 'end' });
    return (
        <div
            ref={drop.setNodeRef}
            className={`flex min-h-8 min-w-10 flex-1 items-center rounded-full px-2 text-sm text-muted-foreground ${drop.isOver ? 'bg-muted ring-2 ring-ring' : ''}`}
        >
            {empty && t('songDrop')}
        </div>
    );
}

export default function MusicArrangementEditor({ view }: { view: EditorView }) {
    const { t } = useTranslation('editor');
    const { t: snippet } = useTranslation('snippets');
    const [state, setState] = useState(view.state);
    const [dragged, setDragged] = useState<Part | null>(null);
    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
    const scan = useMemo(() => scanSong(state.doc.toString()), [state.doc]);
    const saved = state.field(songState).arrangement;
    const plan = saved ?? scan.arrangement;
    const { parts, order } = plan;
    const available = parts.filter((p) => p.start >= 0);
    const blocked = !saved && (scan.invalid.length > 0 || available.length === 0);
    const byId = new Map(parts.map((p) => [p.id, p]));
    const names = new Map<string, string>();
    const counters = new Map<string, number>();
    for (const p of parts) {
        const n = (counters.get(p.kind) ?? 0) + 1;
        counters.set(p.kind, n);
        const title = ['verse', 'chorus', 'bridge', 'intro', 'outro', 'solo'].includes(p.kind)
            ? snippet(p.kind as 'verse' | 'chorus' | 'bridge' | 'intro' | 'outro' | 'solo')
            : p.kind;
        const name =
            p.label ||
            (p.start >= 0 && (p.kind === 'verse' || available.filter((a) => a.kind === p.kind).length > 1)
                ? `${title} ${n}`
                : title);
        names.set(p.id, p.start < 0 ? t('songMissing', { name }) : name);
    }
    function save(next: Arrangement | null) {
        setArrangement(view, next);
        setState(view.state);
    }
    function move(id: string, index: number) {
        const from = order.findIndex((o) => o.id === id);
        const next = [...order];
        const item = from < 0 ? occurrence(id) : next.splice(from, 1)[0];
        next.splice(index, 0, item);
        save({ ...plan, order: next });
    }
    return (
        <fieldset
            className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-3"
            aria-label={t('songOrder')}
            onKeyDown={(event) => {
                if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
                    event.preventDefault();
                    event.stopPropagation();
                    (event.shiftKey ? redo : undo)(view);
                    setState(view.state);
                }
            }}
        >
            <DndContext
                sensors={sensors}
                collisionDetection={pointerWithin}
                onDragStart={({ active }) => {
                    const id = String(active.id);
                    setDragged(byId.get(order.find((o) => o.id === id)?.part ?? id) ?? null);
                }}
                onDragCancel={() => setDragged(null)}
                onDragEnd={({ active, over }) => {
                    setDragged(null);
                    if (!over || active.id === over.id) return;
                    const at = over.id === 'end' ? order.length : order.findIndex((o) => o.id === over.id);
                    if (at >= 0) move(String(active.id), at);
                }}
            >
                <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="text-sm font-medium">{t('songPool')}</h3>
                    <div className="flex items-center">
                        {(
                            [
                                ['undo', Undo2, undo, undoDepth],
                                ['redo', Redo2, redo, redoDepth],
                            ] as const
                        ).map(([key, Icon, command, depth]) => (
                            <Button
                                key={key}
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                disabled={!depth(state)}
                                aria-label={t(key)}
                                title={t(key)}
                                onClick={() => {
                                    command(view);
                                    setState(view.state);
                                }}
                            >
                                <Icon />
                            </Button>
                        ))}
                        <Button type="button" size="sm" variant="ghost" disabled={!saved} onClick={() => save(null)}>
                            {t('reset')}
                        </Button>
                    </div>
                </div>
                <div className="flex flex-wrap gap-2">
                    {available.map((p) => (
                        <Pill
                            key={p.id}
                            id={p.id}
                            part={p}
                            label={names.get(p.id) ?? ''}
                            disabled={blocked}
                            add={() => move(p.id, order.length)}
                        />
                    ))}
                </div>
                <div className="mt-3 border-t border-neutral-300 pt-3 dark:border-neutral-700">
                    {blocked ? (
                        <p role="status" className="text-sm text-muted-foreground">
                            {scan.invalid.length
                                ? t('songInvalid', { lines: scan.invalid.join(', ') })
                                : t('songNoParts')}
                        </p>
                    ) : (
                        <>
                            <h3 className="mb-2 text-sm font-medium">{t('songOrder')}</h3>
                            <div className="flex flex-wrap gap-2">
                                {order.map((o, i) => {
                                    const p = byId.get(o.part);
                                    if (!p) return null;
                                    const name = names.get(p.id) ?? '';
                                    return (
                                        <Pill key={o.id} id={o.id} part={p} label={name} disabled={false}>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger
                                                    className="flex min-h-8 min-w-0 items-center gap-1 rounded-full"
                                                    aria-label={t('songPosition', { name, position: i + 1 })}
                                                >
                                                    <span className="truncate">{name}</span>
                                                    <ChevronDown className="size-3.5 shrink-0" />
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="start">
                                                    <DropdownMenuItem
                                                        disabled={i === 0}
                                                        onClick={() => move(o.id, i - 1)}
                                                    >
                                                        <ArrowLeft />
                                                        {t('songEarlier')}
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        disabled={i === order.length - 1}
                                                        onClick={() => move(o.id, i + 1)}
                                                    >
                                                        <ArrowRight />
                                                        {t('songLater')}
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSub>
                                                        <DropdownMenuSubTrigger>{t('songSwap')}</DropdownMenuSubTrigger>
                                                        <DropdownMenuSubContent>
                                                            {available.map((a) => (
                                                                <DropdownMenuItem
                                                                    key={a.id}
                                                                    disabled={a.id === p.id}
                                                                    onClick={() =>
                                                                        save({
                                                                            ...plan,
                                                                            order: order.map((item) =>
                                                                                item === o
                                                                                    ? { ...o, part: a.id }
                                                                                    : item,
                                                                            ),
                                                                        })
                                                                    }
                                                                >
                                                                    {names.get(a.id)}
                                                                </DropdownMenuItem>
                                                            ))}
                                                        </DropdownMenuSubContent>
                                                    </DropdownMenuSub>
                                                    <DropdownMenuItem
                                                        onClick={() =>
                                                            save({ ...plan, order: order.filter((item) => item !== o) })
                                                        }
                                                    >
                                                        <X />
                                                        {t('remove')}
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </Pill>
                                    );
                                })}
                                <End empty={!order.length} />
                            </div>
                        </>
                    )}
                </div>
                <DragOverlay>
                    {dragged && (
                        <div className={`w-fit rounded-full px-3 py-1 text-sm shadow-md ${color(dragged)}`}>
                            {names.get(dragged.id)}
                        </div>
                    )}
                </DragOverlay>
            </DndContext>
        </fieldset>
    );
}
