import i18n from 'i18next';
import { useTranslation } from 'react-i18next';
import type { CollectionEntry, CollectionProperty } from '@/components/views/table/types';
import type { Widget } from '../../dashboardTypes';

type Collection = { id: number; name: string; properties: CollectionProperty[]; workspace?: { name: string } };
type Table = { properties: CollectionProperty[]; entries: CollectionEntry[] };

import { ArrowDown, ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import type { WorkspaceSummary } from '@/components/workspace/WorkspaceShell';
import { WidgetSelect } from '../../DashboardWidgetSelect';
import { DashboardCollectionTable } from './DashboardCollectionTable';
export function CollectionTableWidget({
    widget,
    editing,
    dashboardCollections,
    dashboardTables,
    change,
    workspace,
}: {
    widget: Widget;
    editing: boolean;
    dashboardCollections: Collection[];
    dashboardTables: Record<string, Table>;
    change: (id: string, updates: Partial<Widget>) => void;
    workspace?: WorkspaceSummary;
}) {
    const { t: tView } = useTranslation('collections');

    return (
        <>
            {editing ? (
                <div className="space-y-2">
                    <div className="space-y-1 text-sm">
                        <span>{tView('collection')}</span>
                        <WidgetSelect
                            label={tView('selectCollection')}
                            value={String(widget.collection_id ?? '')}
                            options={dashboardCollections.map((collection) => ({
                                value: String(collection.id),
                                label: collection.workspace
                                    ? `${collection.workspace.name} · ${collection.name}`
                                    : collection.name,
                            }))}
                            onChange={(value) =>
                                change(widget.id, {
                                    collection_id: Number(value),
                                    property_ids: [],
                                })
                            }
                        />
                    </div>
                    <p className="text-sm font-medium">{tView('properties')}</p>
                    {dashboardCollections
                        .find((collection) => collection.id === widget.collection_id)
                        ?.properties.map((property) => (
                            <label
                                key={property.id}
                                htmlFor={`widget-${widget.id}-property-${property.id}`}
                                className="flex items-center gap-2 text-sm"
                            >
                                <Checkbox
                                    id={`widget-${widget.id}-property-${property.id}`}
                                    aria-label={property.name}
                                    checked={widget.property_ids?.includes(property.id) ?? false}
                                    onCheckedChange={(checked) =>
                                        change(widget.id, {
                                            property_ids: checked
                                                ? [...(widget.property_ids ?? []), property.id]
                                                : (widget.property_ids ?? []).filter((id) => id !== property.id),
                                        })
                                    }
                                />
                                {property.name}
                            </label>
                        ))}
                    {(widget.property_ids?.length ?? 0) > 0 && (
                        <div className="space-y-1 pt-2">
                            <p className="text-sm font-medium">{tView('columnOrder')}</p>
                            {widget.property_ids?.map((id, index, ids) => {
                                const property = dashboardCollections
                                    .find((collection) => collection.id === widget.collection_id)
                                    ?.properties.find((item) => item.id === id);
                                if (!property) return null;
                                function move(direction: -1 | 1) {
                                    const target = index + direction;
                                    if (target < 0 || target >= ids.length) return;
                                    const next = [...ids];
                                    [next[index], next[target]] = [next[target], next[index]];
                                    change(widget.id, { property_ids: next });
                                }
                                return (
                                    <div key={id} className="flex items-center gap-1 text-sm">
                                        <span className="min-w-0 flex-1 truncate">{property.name}</span>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            aria-label={tView('moveUp', { name: property.name })}
                                            disabled={index === 0}
                                            onClick={() => move(-1)}
                                        >
                                            <ArrowUp aria-hidden="true" className="size-4" />
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            aria-label={tView('moveDown', { name: property.name })}
                                            disabled={index === ids.length - 1}
                                            onClick={() => move(1)}
                                        >
                                            <ArrowDown aria-hidden="true" className="size-4" />
                                        </Button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            ) : workspace && dashboardTables[String(widget.collection_id)] ? (
                <DashboardCollectionTable
                    workspace={workspace}
                    entries={dashboardTables[String(widget.collection_id)].entries}
                    properties={(widget.property_ids ?? [])
                        .map((id) =>
                            dashboardTables[String(widget.collection_id)].properties.find(
                                (property) => property.id === id,
                            ),
                        )
                        .filter((property): property is CollectionProperty => Boolean(property))}
                />
            ) : (
                <p className="text-sm text-muted-foreground">{tView('unavailable')}</p>
            )}
        </>
    );
}

export const collectionTableWidgetHeader = {
    get defaultTitle() {
        return i18n.t('collections:tableWidget');
    },
    divider: false,
    getTitle: (name?: string) => name ?? i18n.t('collections:missing'),
};
