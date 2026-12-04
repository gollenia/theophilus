import { ArrowDown, ArrowDownUp, ArrowUp, GripVertical, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { CollectionProperty, SortRule } from './types';

export function SortRulesPopover({
    properties,
    sorts,
    onChange,
}: {
    properties: CollectionProperty[];
    sorts: SortRule[];
    onChange: (sorts: SortRule[]) => void;
}) {
    function update(index: number, rule: SortRule): void {
        onChange(sorts.map((item, itemIndex) => (itemIndex === index ? rule : item)));
    }
    function move(index: number, offset: number): void {
        const target = index + offset;
        if (target < 0 || target >= sorts.length) return;
        const next = [...sorts];
        [next[index], next[target]] = [next[target], next[index]];
        onChange(next);
    }
    return (
        <Popover>
            <PopoverTrigger
                render={
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Sortierung"
                        title={sorts.length ? `Sortierung (${sorts.length})` : 'Sortierung'}
                    >
                        <ArrowDownUp />
                    </Button>
                }
            />
            <PopoverContent align="end" className="w-96 max-w-[calc(100vw-2rem)]">
                <div className="space-y-2">
                    <p className="font-medium">Sortierung</p>
                    {sorts.map((rule, index) => (
                        // biome-ignore lint/a11y/noStaticElementInteractions: Drag and drop supplements the accessible reorder buttons.
                        <div
                            className="flex items-center gap-1"
                            draggable
                            key={rule.property_id}
                            onDragStart={(event) => event.dataTransfer.setData('text/plain', index.toString())}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={(event) => {
                                const from = Number(event.dataTransfer.getData('text/plain'));
                                if (from === index) return;
                                const next = [...sorts];
                                const [moved] = next.splice(from, 1);
                                next.splice(index, 0, moved);
                                onChange(next);
                            }}
                        >
                            <GripVertical className="size-4 text-muted-foreground" />
                            <Button
                                type="button"
                                aria-label="Sortierregel nach oben verschieben"
                                size="icon-xs"
                                variant="ghost"
                                disabled={index === 0}
                                onClick={() => move(index, -1)}
                            >
                                <ArrowUp />
                            </Button>
                            <Button
                                type="button"
                                aria-label="Sortierregel nach unten verschieben"
                                size="icon-xs"
                                variant="ghost"
                                disabled={index === sorts.length - 1}
                                onClick={() => move(index, 1)}
                            >
                                <ArrowDown />
                            </Button>
                            <Select
                                items={Object.fromEntries(
                                    properties.map((property) => [String(property.id), property.name]),
                                )}
                                value={rule.property_id.toString()}
                                onValueChange={(value) => {
                                    if (value !== null) update(index, { ...rule, property_id: Number(value) });
                                }}
                            >
                                <SelectTrigger className="min-w-0 flex-1">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {properties.map((property) => (
                                        <SelectItem key={property.id} value={property.id.toString()}>
                                            {property.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button
                                aria-label={rule.direction === 'asc' ? 'Aufsteigend sortiert' : 'Absteigend sortiert'}
                                size="icon-xs"
                                variant="ghost"
                                onClick={() =>
                                    update(index, { ...rule, direction: rule.direction === 'asc' ? 'desc' : 'asc' })
                                }
                            >
                                {rule.direction === 'asc' ? <ArrowUp /> : <ArrowDown />}
                            </Button>
                            <Button
                                aria-label="Regel entfernen"
                                size="icon-xs"
                                variant="ghost"
                                onClick={() => onChange(sorts.filter((_, itemIndex) => itemIndex !== index))}
                            >
                                <Trash2 />
                            </Button>
                        </div>
                    ))}
                    <Button
                        size="sm"
                        variant="ghost"
                        disabled={properties.length === 0 || sorts.length === properties.length}
                        onClick={() => {
                            const property = properties.find(
                                (item) => !sorts.some((rule) => rule.property_id === item.id),
                            );
                            if (property) onChange([...sorts, { property_id: property.id, direction: 'asc' }]);
                        }}
                    >
                        <Plus />
                        Sortierregel
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    );
}
