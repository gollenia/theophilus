import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { PropertyOptionBadge } from '../PropertyOptionBadge';
import type { CollectionProperty } from '../types';

export function MultiSelectEditor({
    options,
    selectedIds,
    onCreate,
    onSave,
    onClose,
}: {
    options: CollectionProperty['options'];
    selectedIds: number[];
    onCreate: (label: string) => Promise<import('../types').PropertyOption>;
    onSave: (ids: number[]) => void;
    onClose: () => void;
}) {
    const [selected, setSelected] = useState(selectedIds);
    const [label, setLabel] = useState('');
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    async function create(): Promise<void> {
        const name = label.trim();
        if (!name || pending) return;
        setPending(true);
        setError('');
        try {
            const option = await onCreate(name);
            setSelected((ids) => [...ids, option.id]);
            setLabel('');
        } catch {
            setError('Tag konnte nicht angelegt werden. Möglicherweise existiert er bereits.');
        } finally {
            setPending(false);
        }
    }
    return (
        <Popover
            defaultOpen
            onOpenChange={(open) => {
                if (!open && !pending) onClose();
            }}
        >
            <PopoverTrigger render={<Button variant="ghost">Tags auswählen</Button>} />
            <PopoverContent align="start" className="space-y-2">
                {options.map((option) => (
                    <Label className="flex items-center gap-2" key={option.id}>
                        <input
                            type="checkbox"
                            checked={selected.includes(option.id)}
                            onChange={(event) =>
                                setSelected(
                                    event.target.checked
                                        ? [...selected, option.id]
                                        : selected.filter((id) => id !== option.id),
                                )
                            }
                        />
                        <PropertyOptionBadge option={option} />
                    </Label>
                ))}
                <div className="flex gap-2">
                    <Input
                        aria-label="Neuer Tag"
                        placeholder="Neuer Tag"
                        value={label}
                        onChange={(event) => setLabel(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                                event.preventDefault();
                                void create();
                            }
                        }}
                    />
                    <Button type="button" size="sm" disabled={pending || !label.trim()} onClick={() => void create()}>
                        Hinzufügen
                    </Button>
                </div>
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
                <Button
                    size="sm"
                    disabled={pending}
                    onClick={() => {
                        onSave(selected);
                        onClose();
                    }}
                >
                    Speichern
                </Button>
            </PopoverContent>
        </Popover>
    );
}
