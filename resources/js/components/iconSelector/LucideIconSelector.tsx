import { icons } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ColorPicker } from '@/components/ui/color-picker';
import { Input } from '@/components/ui/input';
import { colorStyle } from '@/lib/color-palette';

interface LucideIconSelectorProps {
    onSelect: (name: string) => void;
    color?: string | null;
    onColorChange?: (color: string | null) => void;
}

const lucideIcons = Object.entries(icons);

export function LucideIconSelector({ onSelect, color, onColorChange }: LucideIconSelectorProps) {
    const [query, setQuery] = useState('');
    const matchingIcons = useMemo(() => {
        const normalizedQuery = query.trim().toLowerCase();

        if (!normalizedQuery) {
            return lucideIcons;
        }

        return lucideIcons.filter(([name]) => name.toLowerCase().includes(normalizedQuery));
    }, [query]);

    return (
        <div className="grid gap-3">
            <div className="flex items-center gap-3">
                <Input
                    aria-label="Lucide-Icons durchsuchen"
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Icons durchsuchen …"
                    value={query}
                />
                {onColorChange && (
                    <div className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                        <span>Farbe</span>
                        <ColorPicker label="Iconfarbe" value={color ?? null} onChange={onColorChange} />
                    </div>
                )}
            </div>
            <div className="grid max-h-96 grid-cols-6 gap-2 overflow-y-auto pr-1 sm:grid-cols-8">
                {matchingIcons.map(([name, Icon]) => (
                    <Button
                        aria-label={`${name} auswählen`}
                        key={name}
                        onClick={() => onSelect(name)}
                        size="icon-lg"
                        title={name}
                        variant="outline"
                        className={color ? colorStyle(color).icon : undefined}
                    >
                        <Icon aria-hidden="true" />
                    </Button>
                ))}
            </div>
            {matchingIcons.length === 0 && <p className="text-sm text-muted-foreground">Keine Icons gefunden.</p>}
        </div>
    );
}
