import { Link, router } from '@inertiajs/react';
import { GripVertical, Group } from 'lucide-react';
import { useEffect, useState } from 'react';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { show as showIcon } from '@/routes/articles/icon';
import { show as showCover } from '@/routes/articles/cover-image';
import { Badge } from '@/components/ui/badge';
import { Frame, FrameHeader, FramePanel, FrameTitle } from '@/components/ui/frame';
import { Kanban, KanbanBoard, KanbanColumn, KanbanColumnContent, KanbanItem, KanbanItemHandle, KanbanOverlay } from '@/components/ui/kanban';
import { show as showArticle } from '@/routes/articles';
import { configure, move } from '@/routes/collections/board';
import { moveBoardItem } from './moveBoardItem';
import { jsonRequest } from '../table/propertyValueApi';
import { PropertyOptionBadge } from '../table/PropertyOptionBadge';
import { CardPropertySelector } from '../cards/CardPropertySelector';
import { EntryPropertyList } from '../EntryPropertyList';
import { PropertyChoicePopover } from '../PropertyChoicePopover';
import { ViewToolbarSlot } from '../ViewToolbarSlot';
import type { CollectionEntry, CollectionProperty } from '../table/types';

type Board = { settings: { property_id?: number; order?: number[] } | null } | null;
type Props = { toolbarTarget: HTMLElement | null; workspace: { slug: string; role?: string }; collection: { id: number }; entries: CollectionEntry[]; properties: CollectionProperty[]; board: Board };

export function CollectionBoardView({ toolbarTarget, workspace, collection, entries, properties, board }: Props) {
    const canEdit = workspace.role === 'owner' || workspace.role === 'editor';
    const selectProperties = properties.filter((property) => property.type === 'select');
    const property = selectProperties.find((item) => item.id === board?.settings?.property_id);
    const hiddenKey = `collection-board-hidden-properties:${workspace.slug}:${collection.id}`;
    const [hiddenIds, setHiddenIds] = useState<number[]>(() => {
        try {
            const stored: unknown = JSON.parse(window.localStorage.getItem(hiddenKey) ?? 'null');
            return Array.isArray(stored) ? stored.filter((id): id is number => Number.isSafeInteger(id) && id > 0) : properties.map((item) => item.id);
        } catch { return properties.map((item) => item.id); }
    });
    function updateHiddenIds(ids: number[]) {
        setHiddenIds(ids);
        try { window.localStorage.setItem(hiddenKey, JSON.stringify(ids)); } catch { /* The current selection remains available for this visit. */ }
    }
    const coverKey = `collection-board-show-cover:${workspace.slug}:${collection.id}`;
    const [showCoverImage, setShowCoverImage] = useState(() => {
        try { return window.localStorage.getItem(coverKey) !== 'false'; } catch { return true; }
    });
    function updateShowCover(show: boolean) {
        setShowCoverImage(show);
        try { window.localStorage.setItem(coverKey, String(show)); } catch { /* The current selection remains available for this visit. */ }
    }
    const visibleProperties = properties.filter((item) => !hiddenIds.includes(item.id));
    const [columns, setColumns] = useState<Record<string, CollectionEntry[]>>({});
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => {
        const next: Record<string, CollectionEntry[]> = { unassigned: [] };
        property?.options.forEach((option) => { next[`option-${option.id}`] = []; });
        const order = board?.settings?.order ?? [];
        const ordered = [...entries].sort((a, b) => { const ai = order.indexOf(a.id); const bi = order.indexOf(b.id); return (ai < 0 ? Number.MAX_SAFE_INTEGER : ai) - (bi < 0 ? Number.MAX_SAFE_INTEGER : bi) || a.id - b.id; });
        ordered.forEach((entry) => { const option = entry.property_values.find((value) => value.property_id === property?.id)?.options[0]; const key = option ? `option-${option.id}` : 'unassigned'; (next[key] ?? next.unassigned).push(entry); });
        setColumns(next);
    }, [entries, property, board]);
    async function configureProperty(id: string) {
        setPending(true); setError('');
        try { await jsonRequest(configure.url({ workspace, collection }), { property_id: Number(id) }); router.reload({ only: ['boardView', 'entries'], onFinish: () => setPending(false) }); }
        catch { setError('Die Board-Einstellung konnte nicht gespeichert werden.'); setPending(false); }
    }
    async function commit(next: Record<string, CollectionEntry[]>, articleId: string, target: string) {
        if (!property || pending) return;
        setPending(true); setError('');
        try { await jsonRequest(move.url({ workspace, collection }), { property_id: property.id, article_id: Number(articleId), option_id: target === 'unassigned' ? null : Number(target.replace('option-', '')), order: Object.values(next).flat().map((entry) => entry.id) }); router.reload({ only: ['boardView', 'entries'], onFinish: () => setPending(false) }); }
        catch { setError('Die Änderung konnte nicht gespeichert werden. Das Board wird aktualisiert.'); router.reload({ only: ['boardView', 'entries'], onFinish: () => setPending(false) }); }
    }
    return <div className="space-y-4">
        <ViewToolbarSlot target={toolbarTarget}>
            {canEdit && <PropertyChoicePopover icon={Group} label="Gruppieren nach" placeholder="Select-Property auswählen" emptyMessage="Keine Select-Property vorhanden." properties={selectProperties} selectedId={property?.id} pending={pending} onChange={(id) => void configureProperty(id)} />}
            <CardPropertySelector heading="Board-Karten anpassen" properties={properties} hiddenIds={hiddenIds} showCover={showCoverImage} onChange={updateHiddenIds} onCoverChange={updateShowCover} />
        </ViewToolbarSlot>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {!property ? <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">{selectProperties.length ? 'Wähle eine Select-Property für die Spalten.' : 'Für das Board wird eine Select-Property benötigt. Erstelle sie in der Tabellenansicht.'}</p> : (
            <Kanban value={columns} onValueChange={setColumns} getItemValue={(entry: CollectionEntry) => String(entry.id)} onMove={({ event, activeContainer, activeIndex, overContainer, overIndex }) => {
                const next = moveBoardItem(columns, activeContainer, overContainer, activeIndex, overIndex);
                if (!next || (activeContainer === overContainer && activeIndex === overIndex)) return;
                setColumns(next);
                void commit(next, String(event.active.id), overContainer);
            }}>
                <KanbanBoard className="flex items-stretch overflow-x-auto pb-4">
                    {Object.entries(columns).map(([id, items]) => {
                        const option = property.options.find((item) => `option-${item.id}` === id);
                        return <KanbanColumn key={id} value={id} className="w-72 shrink-0">
                            <Frame spacing="sm" className="h-full min-h-32">
                                <FrameHeader className="flex flex-row items-center gap-2">
                                    <FrameTitle className="min-w-0">{option ? <PropertyOptionBadge option={option} /> : 'Ohne Auswahl'}</FrameTitle>
                                    <Badge variant="secondary" radius="full" className="ml-auto" aria-label={`${items.length} Einträge`}>{items.length}</Badge>
                                </FrameHeader>
                                <KanbanColumnContent value={id} className="min-h-12 p-0.5">
                                    {items.map((entry) => <KanbanItem key={entry.id} value={String(entry.id)} disabled={!canEdit || pending} className="data-[disabled=true]:opacity-100">
                                        <KanbanItemHandle asChild cursor={canEdit && !pending}>
                                            <Frame variant="ghost" spacing="sm" className="p-0" onDragStart={(event) => event.preventDefault()}>
                                                <FramePanel className="p-3">
                                                    {showCoverImage && entry.cover_image_path && <img alt="" className="mb-2 h-28 w-full rounded object-cover" src={showCover.url({ workspace, article: entry }, { query: { v: entry.updated_at ?? '' } })} />}
                                                    <div className="flex items-center gap-2">
                                                        {canEdit && <button type="button" aria-label={`${entry.title || 'Eintrag'} verschieben`}><GripVertical aria-hidden="true" className="size-4 text-muted-foreground" /></button>}
                                                        <ArticleIcon article={entry} uploadUrl={showIcon.url({ workspace, article: entry })} />
                                                        <Link className="min-w-0 flex-1 truncate hover:underline" href={showArticle.url({ workspace, article: entry })}>{entry.title || 'Unbenannt'}</Link>
                                                    </div>
                                                    <EntryPropertyList entry={entry} properties={visibleProperties} className="mt-2 space-y-1" />
                                                </FramePanel>
                                            </Frame>
                                        </KanbanItemHandle>
                                    </KanbanItem>)}
                                </KanbanColumnContent>
                            </Frame>
                        </KanbanColumn>;
                    })}
                </KanbanBoard>
                <KanbanOverlay className="rounded-md border-2 border-dashed bg-muted/10" />
            </Kanban>
        )}
    </div>;
}
