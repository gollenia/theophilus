import { icons } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface LucideIconSelectorProps {
    onSelect: (name: string) => void;
}

const lucideIcons = Object.entries(icons);

export function LucideIconSelector({ onSelect }: LucideIconSelectorProps) {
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
            <Input
                aria-label="Lucide-Icons durchsuchen"
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Icons durchsuchen …"
                value={query}
            />
            <div className="grid max-h-96 grid-cols-6 gap-2 overflow-y-auto pr-1 sm:grid-cols-8">
                {matchingIcons.map(([name, Icon]) => (
                    <Button
                        aria-label={`${name} auswählen`}
                        key={name}
                        onClick={() => onSelect(name)}
                        size="icon-lg"
                        title={name}
                        variant="outline"
                    >
                        <Icon aria-hidden="true" />
                    </Button>
                ))}
            </div>
            {matchingIcons.length === 0 && <p className="text-sm text-muted-foreground">Keine Icons gefunden.</p>}
        </div>
    );
}
