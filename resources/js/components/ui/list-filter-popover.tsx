import { SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './button';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from './popover';

export function ListFilterPopover({
    active,
    children,
    onReset,
}: {
    active: boolean;
    children: ReactNode;
    onReset: () => void;
}) {
    return (
        <Popover>
            <PopoverTrigger
                render={<Button className="max-sm:ml-auto" size="sm" variant={active ? 'secondary' : 'ghost'} />}
            >
                <SlidersHorizontal /> Filter
            </PopoverTrigger>
            <PopoverContent align="end">
                <PopoverTitle>Filter</PopoverTitle>
                {children}
                <Button variant="outline" onClick={onReset}>
                    Filter zurücksetzen
                </Button>
            </PopoverContent>
        </Popover>
    );
}
