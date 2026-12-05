import { type LucideIcon, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export type WidgetChoice<T extends string> = {
    type: T;
    label: string;
    icon: LucideIcon;
    disabled?: boolean;
    reason?: string;
};

export function AddWidget<T extends string>({
    choices,
    onAdd,
}: {
    choices: WidgetChoice<T>[];
    onAdd: (type: T) => void;
}) {
    const [open, setOpen] = useState(false);
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <Button type="button" variant="outline">
                        <Plus /> Widget hinzufügen
                    </Button>
                }
            />
            <PopoverContent align="start" className="w-auto max-w-[calc(100vw-2rem)] space-y-3">
                <p className="text-sm font-medium">Widget hinzufügen</p>
                <div className="grid grid-cols-3 gap-1">
                    {choices.map(({ type, label, icon: Icon, disabled, reason }) => (
                        <button
                            key={type}
                            type="button"
                            disabled={disabled}
                            title={disabled ? reason : undefined}
                            onClick={() => {
                                setOpen(false);
                                onAdd(type);
                            }}
                            className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-md px-1 text-center text-sm hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40 sm:w-24"
                        >
                            <Icon aria-hidden="true" className="size-5" />
                            <span className="leading-tight">{label}</span>
                        </button>
                    ))}
                </div>
            </PopoverContent>
        </Popover>
    );
}
