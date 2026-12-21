import { CornerDownLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { CommandEmpty, CommandGroup, CommandItem, CommandList } from '@/components/ui/command';

export type Option = {
    page?: boolean;
    value: string;
    title: string;
    description?: string;
    icon: ReactNode;
    run: () => void;
};
export function CommandResults({
    groups,
    pending,
    empty,
}: {
    groups: { label: string; items: Option[] }[];
    pending: boolean;
    empty: string;
}) {
    return (
        <CommandList className="max-h-[min(60dvh,34rem)] p-1">
            <CommandEmpty>{empty}</CommandEmpty>
            {groups.map((group) => (
                <CommandGroup
                    key={group.label}
                    heading={group.label || undefined}
                    className="**:[[cmdk-group-heading]]:truncate"
                >
                    {group.items.map(({ value, title, description, icon, run }) => (
                        <CommandItem
                            key={value}
                            value={value}
                            disabled={pending}
                            onSelect={run}
                            className="gap-3 px-3 py-2.5"
                        >
                            {icon}
                            <span className="grid min-w-0 gap-0.5">
                                <span data-title className="truncate font-medium">
                                    {title}
                                </span>
                                {description && <span className="text-xs text-muted-foreground">{description}</span>}
                            </span>
                            <CornerDownLeft
                                aria-hidden="true"
                                className="ml-auto invisible group-data-[selected=true]/command-item:visible"
                            />
                        </CommandItem>
                    ))}
                </CommandGroup>
            ))}
        </CommandList>
    );
}
