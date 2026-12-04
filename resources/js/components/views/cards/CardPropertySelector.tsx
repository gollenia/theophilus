import { Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { CollectionProperty } from '../table/types';

export function CardPropertySelector({
    properties,
    hiddenIds,
    showCover,
    onChange,
    onCoverChange,
    heading = 'Karten anpassen',
}: {
    properties: CollectionProperty[];
    hiddenIds: number[];
    showCover?: boolean;
    onChange: (ids: number[]) => void;
    onCoverChange?: (show: boolean) => void;
    heading?: string;
}) {
    return (
        <Popover>
            <PopoverTrigger
                render={
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Properties auswählen"
                        title="Properties auswählen"
                    >
                        <Settings2 />
                    </Button>
                }
            />
            <PopoverContent align="start" className="w-72 space-y-3">
                <div>
                    <p className="text-sm font-semibold">{heading}</p>
                    <p className="text-xs text-muted-foreground">Wähle, welche Inhalte angezeigt werden.</p>
                </div>
                {onCoverChange && (
                    <Label className="flex cursor-pointer items-center gap-2 text-sm">
                        <Checkbox checked={showCover} onCheckedChange={(checked) => onCoverChange(checked === true)} />
                        <span>Titelbild</span>
                    </Label>
                )}
                {properties.length ? (
                    <div className="max-h-64 space-y-3 overflow-y-auto">
                        {properties.map((property) => (
                            <Label key={property.id} className="flex cursor-pointer items-center gap-2 text-sm">
                                <Checkbox
                                    checked={!hiddenIds.includes(property.id)}
                                    onCheckedChange={(checked) =>
                                        onChange(
                                            checked === true
                                                ? hiddenIds.filter((id) => id !== property.id)
                                                : [...hiddenIds, property.id],
                                        )
                                    }
                                />
                                <span className="min-w-0 truncate">{property.name}</span>
                            </Label>
                        ))}
                    </div>
                ) : (
                    <p className="text-sm text-muted-foreground">Keine Properties vorhanden.</p>
                )}
                <div className="flex gap-2 border-t pt-3">
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                            onChange([]);
                            onCoverChange?.(true);
                        }}
                    >
                        Alle anzeigen
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                            onChange(properties.map((property) => property.id));
                            onCoverChange?.(false);
                        }}
                    >
                        Alle ausblenden
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    );
}
