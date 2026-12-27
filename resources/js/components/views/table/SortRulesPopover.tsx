import { ArrowDown, ArrowDownUp, ArrowUp, GripVertical, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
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
    const { t: tView } = useTranslation('collections');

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
                        aria-label={tView('sorting')}
                        title={sorts.length ? tView('sortCount', { count: sorts.length }) : tView('sorting')}
                    >
                        <ArrowDownUp />
                    </Button>
                }
            />
            <PopoverContent align="end" className="w-96 max-w-[calc(100vw-2rem)]">
                <div className="space-y-2">
                    <p className="font-medium">{tView('sorting')}</p>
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
                                aria-label={tView('sortUp')}
                                size="icon-xs"
                                variant="ghost"
                                disabled={index === 0}
                                onClick={() => move(index, -1)}
                            >
                                <ArrowUp />
                            </Button>
                            <Button
                                type="button"
                                aria-label={tView('sortDown')}
                                size="icon-xs"
                                variant="ghost"
                                disabled={index === sorts.length - 1}
                                onClick={() => move(index, 1)}
                            >
                                <ArrowDown />
                            </Button>
                            <Select
                                modal={false}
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
                                <SelectContent alignItemWithTrigger={false}>
                                    {properties.map((property) => (
                                        <SelectItem key={property.id} value={property.id.toString()}>
                                            {property.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button
                                aria-label={rule.direction === 'asc' ? tView('ascending') : tView('descending')}
                                size="icon-xs"
                                variant="ghost"
                                onClick={() =>
                                    update(index, { ...rule, direction: rule.direction === 'asc' ? 'desc' : 'asc' })
                                }
                            >
                                {rule.direction === 'asc' ? <ArrowUp /> : <ArrowDown />}
                            </Button>
                            <Button
                                aria-label={tView('removeRule')}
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
                        {tView('sortRule')}
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    );
}
