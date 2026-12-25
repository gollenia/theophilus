import { Link, router } from '@inertiajs/react';
import { GripVertical, Group } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CoverFocalImage } from '@/components/article/CoverFocalImage';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { Badge } from '@/components/ui/badge';
import { Frame, FrameHeader, FramePanel, FrameTitle } from '@/components/ui/frame';
import {
    Kanban,
    KanbanBoard,
    KanbanColumn,
    KanbanColumnContent,
    KanbanColumnHandle,
    KanbanItem,
    KanbanItemHandle,
    KanbanOverlay,
} from '@/components/ui/kanban';
import { show as showArticle } from '@/routes/articles';
import { show as showCover } from '@/routes/articles/cover-image';
import { show as showIcon } from '@/routes/articles/icon';
import { configure, move } from '@/routes/collections/board';
import { CardPropertySelector } from '../cards/CardPropertySelector';
import { EntryPropertyList } from '../EntryPropertyList';
import { PropertyChoicePopover } from '../PropertyChoicePopover';
import { PropertyOptionBadge } from '../table/PropertyOptionBadge';
import { jsonRequest, RequestError } from '../table/propertyValueApi';
import type { CollectionEntry, CollectionProperty } from '../table/types';
import { ViewToolbarSlot } from '../ViewToolbarSlot';

type Board = { settings: { property_id?: number; order?: number[]; column_order?: string[] } | null } | null;
type Props = {
    toolbarTarget: HTMLElement | null;
    searchActive: boolean;
    workspace: { slug: string; role?: string | null };
    collection: { id: number };
    entries: CollectionEntry[];
    properties: CollectionProperty[];
    board: Board;
};

export function CollectionBoardView({
    toolbarTarget,
    searchActive,
    workspace,
    collection,
    entries,
    properties,
    board,
}: Props) {
    const { t: tView } = useTranslation('collections');

    const canEdit = workspace.role === 'owner' || workspace.role === 'editor';
    const canMove = canEdit && !searchActive;
    const selectProperties = properties.filter((property) => property.type === 'select' || property.type === 'status');
    const property = selectProperties.find((item) => item.id === board?.settings?.property_id);
    const hiddenKey = `collection-board-hidden-properties:${workspace.slug}:${collection.id}`;
    const [hiddenIds, setHiddenIds] = useState<number[]>(() => {
        try {
            const stored: unknown = JSON.parse(window.localStorage.getItem(hiddenKey) ?? 'null');
            return Array.isArray(stored)
                ? stored.filter((id): id is number => Number.isSafeInteger(id) && id > 0)
                : properties.map((item) => item.id);
        } catch {
            return properties.map((item) => item.id);
        }
    });
    function updateHiddenIds(ids: number[]) {
        setHiddenIds(ids);
        try {
            window.localStorage.setItem(hiddenKey, JSON.stringify(ids));
        } catch {
            /* The current selection remains available for this visit. */
        }
    }
    const coverKey = `collection-board-show-cover:${workspace.slug}:${collection.id}`;
    const [showCoverImage, setShowCoverImage] = useState(() => {
        try {
            return window.localStorage.getItem(coverKey) !== 'false';
        } catch {
            return true;
        }
    });
    function updateShowCover(show: boolean) {
        setShowCoverImage(show);
        try {
            window.localStorage.setItem(coverKey, String(show));
        } catch {
            /* The current selection remains available for this visit. */
        }
    }
    const visibleProperties = properties.filter((item) => !hiddenIds.includes(item.id));
    const [columns, setColumns] = useState<Record<string, CollectionEntry[]>>({});
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => {
        const next: Record<string, CollectionEntry[]> = { unassigned: [] };
        property?.options.forEach((option) => {
            next[`option-${option.id}`] = [];
        });
        const order = board?.settings?.order ?? [];
        const ordered = [...entries].sort((a, b) => {
            const ai = order.indexOf(a.id);
            const bi = order.indexOf(b.id);
            return (ai < 0 ? Number.MAX_SAFE_INTEGER : ai) - (bi < 0 ? Number.MAX_SAFE_INTEGER : bi) || a.id - b.id;
        });
        ordered.forEach((entry) => {
            const option = entry.property_values.find((value) => value.property_id === property?.id)?.options[0];
            const key = option ? `option-${option.id}` : 'unassigned';
            (next[key] ?? next.unassigned).push(entry);
        });
        const orderedKeys = board?.settings?.column_order ?? [];
        const keys = [
            ...orderedKeys.filter((key) => key in next),
            ...Object.keys(next).filter((key) => !orderedKeys.includes(key)),
        ];
        setColumns(Object.fromEntries(keys.map((key) => [key, next[key]])));
    }, [entries, property, board]);
    async function configureProperty(id: string) {
        setPending(true);
        setError('');
        try {
            await jsonRequest(configure.url({ workspace, collection }), { property_id: Number(id) });
            router.reload({ only: ['boardView', 'entries'], onFinish: () => setPending(false) });
        } catch {
            setError(tView('boardSettingsFailed'));
            setPending(false);
        }
    }
    async function commit(next: Record<string, CollectionEntry[]>, articleId: string, target: string) {
        if (!property || pending) return;
        setPending(true);
        setError('');
        try {
            await jsonRequest(move.url({ workspace, collection }), {
                property_id: property.id,
                article_id: Number(articleId),
                revision:
                    entries
                        .find((entry) => entry.id === Number(articleId))
                        ?.property_values.find((value) => value.property_id === property.id)?.revision ?? 0,
                option_id: target === 'unassigned' ? null : Number(target.replace('option-', '')),
                expected_order: board?.settings?.order ?? [],
                order: Object.values(next)
                    .flat()
                    .map((entry) => entry.id),
            });
            router.reload({ only: ['boardView', 'entries'], onFinish: () => setPending(false) });
        } catch (e) {
            setError(e instanceof RequestError && e.status === 409 ? e.message : tView('boardFailed'));
            router.reload({ only: ['boardView', 'entries'], onFinish: () => setPending(false) });
        }
    }
    return (
        <div className="space-y-4">
            <ViewToolbarSlot target={toolbarTarget}>
                {canEdit && (
                    <PropertyChoicePopover
                        icon={Group}
                        label={tView('groupBy')}
                        placeholder={tView('statusOrSelect')}
                        emptyMessage={tView('noBoardProperty')}
                        properties={selectProperties}
                        selectedId={property?.id}
                        pending={pending}
                        onChange={(id) => void configureProperty(id)}
                    />
                )}
                <CardPropertySelector
                    heading={tView('boardOptions')}
                    properties={properties}
                    hiddenIds={hiddenIds}
                    showCover={showCoverImage}
                    onChange={updateHiddenIds}
                    onCoverChange={updateShowCover}
                />
            </ViewToolbarSlot>
            {error && (
                <p role="alert" className="text-sm text-red-600">
                    {error}
                </p>
            )}
            {canEdit && searchActive && property && (
                <p className="text-sm text-muted-foreground">{tView('clearToMove')}</p>
            )}
            {!property ? (
                <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
                    {selectProperties.length ? tView('boardSetup') : tView('boardMissing')}
                </p>
            ) : (
                <Kanban
                    value={columns}
                    onValueChange={setColumns}
                    getItemValue={(entry: CollectionEntry) => String(entry.id)}
                    restoreOnCancel
                    onValueCommit={(next, meta) => {
                        if (!property || !canMove || pending) {
                            setColumns(meta.previousValue);
                            return;
                        }
                        if (meta.kind === 'column') {
                            setPending(true);
                            setError('');
                            void jsonRequest(configure.url({ workspace, collection }), {
                                property_id: property.id,
                                expected_column_order: board?.settings?.column_order ?? [],
                                column_order: Object.keys(next),
                            })
                                .then(() =>
                                    router.reload({
                                        only: ['boardView', 'entries'],
                                        onFinish: () => setPending(false),
                                    }),
                                )
                                .catch((e) => {
                                    if (e instanceof RequestError && e.status === 409) {
                                        setError(e.message);
                                        router.reload({
                                            only: ['boardView', 'entries'],
                                            onFinish: () => setPending(false),
                                        });
                                        return;
                                    }
                                    setColumns(meta.previousValue);
                                    setPending(false);
                                    setError(tView('groupOrderFailed'));
                                });
                            return;
                        }
                        const target = Object.keys(next).find((key) =>
                            next[key].some((entry) => String(entry.id) === String(meta.event.active.id)),
                        );
                        if (target) void commit(next, String(meta.event.active.id), target);
                    }}
                >
                    <KanbanBoard className="flex items-stretch overflow-x-auto pb-4">
                        {Object.entries(columns).map(([id, items]) => {
                            const option = property.options.find((item) => `option-${item.id}` === id);
                            return (
                                <KanbanColumn
                                    key={id}
                                    value={id}
                                    disabled={!canMove || pending}
                                    className="w-72 shrink-0"
                                >
                                    <Frame spacing="sm" className="h-full min-h-32">
                                        <FrameHeader className="flex flex-row items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <FrameTitle className="min-w-0">
                                                    {option ? (
                                                        <PropertyOptionBadge option={option} />
                                                    ) : (
                                                        tView('unassigned')
                                                    )}
                                                </FrameTitle>
                                                <Badge
                                                    variant="secondary"
                                                    radius="full"
                                                    className="ml-auto"
                                                    aria-label={tView('entryCount', { count: items.length })}
                                                >
                                                    {items.length}
                                                </Badge>
                                            </div>
                                            {canMove && (
                                                <KanbanColumnHandle
                                                    aria-label={`${option?.label ?? tView('unassigned')} verschieben`}
                                                >
                                                    <GripVertical
                                                        aria-hidden="true"
                                                        className="size-4 text-muted-foreground"
                                                    />
                                                </KanbanColumnHandle>
                                            )}
                                        </FrameHeader>
                                        <KanbanColumnContent value={id} className="min-h-12 p-0.5">
                                            {items.map((entry) => (
                                                <KanbanItem
                                                    key={entry.id}
                                                    value={String(entry.id)}
                                                    disabled={!canMove || pending}
                                                    className="data-[disabled=true]:opacity-100"
                                                >
                                                    <KanbanItemHandle
                                                        cursor={canMove && !pending}
                                                        render={
                                                            <Frame
                                                                variant="ghost"
                                                                spacing="sm"
                                                                className="p-0"
                                                                onDragStart={(event) => event.preventDefault()}
                                                            />
                                                        }
                                                    >
                                                        <FramePanel className="p-3">
                                                            {showCoverImage && entry.cover_image_path && (
                                                                <CoverFocalImage
                                                                    alt=""
                                                                    className="mb-2 h-28 w-full rounded object-cover"
                                                                    focusX={entry.cover_focus_x}
                                                                    focusY={entry.cover_focus_y}
                                                                    src={showCover.url(
                                                                        { workspace, article: entry },
                                                                        {
                                                                            query: {
                                                                                size: 'card',
                                                                                v: entry.updated_at ?? '',
                                                                            },
                                                                        },
                                                                    )}
                                                                />
                                                            )}
                                                            <div className="flex items-center gap-2">
                                                                <ArticleIcon
                                                                    article={entry}
                                                                    uploadUrl={showIcon.url({
                                                                        workspace,
                                                                        article: entry,
                                                                    })}
                                                                />
                                                                <Link
                                                                    className="min-w-0 flex-1 truncate font-bold text-sm"
                                                                    href={showArticle.url({
                                                                        workspace,
                                                                        article: entry,
                                                                    })}
                                                                >
                                                                    {entry.title || tView('unnamed')}
                                                                </Link>
                                                            </div>
                                                            <EntryPropertyList
                                                                entry={entry}
                                                                properties={visibleProperties}
                                                                className="mt-2 space-y-1"
                                                            />
                                                        </FramePanel>
                                                    </KanbanItemHandle>
                                                </KanbanItem>
                                            ))}
                                        </KanbanColumnContent>
                                    </Frame>
                                </KanbanColumn>
                            );
                        })}
                    </KanbanBoard>
                    <KanbanOverlay>
                        {({ value, variant }) =>
                            variant === 'column' ? (
                                <div className="h-32 w-72 rounded-md border-2 border-dashed border-primary bg-accent/70" />
                            ) : (
                                <div className="w-72 rounded-md border bg-popover p-3 text-sm shadow-lg">
                                    {Object.values(columns)
                                        .flat()
                                        .find((entry) => String(entry.id) === String(value))?.title || tView('unnamed')}
                                </div>
                            )
                        }
                    </KanbanOverlay>
                </Kanban>
            )}
        </div>
    );
}
