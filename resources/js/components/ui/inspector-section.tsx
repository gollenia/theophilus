import { Collapsible } from '@base-ui/react/collapsible';
import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from './card';

export function InspectorSection({
    title,
    icon,
    children,
    defaultOpen = true,
    open,
    onOpenChange,
}: {
    title: string;
    icon?: ReactNode;
    children: ReactNode;
    defaultOpen?: boolean;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
}) {
    return (
        <Collapsible.Root
            open={open}
            onOpenChange={onOpenChange}
            defaultOpen={open === undefined ? defaultOpen : undefined}
            render={
                <Card className="min-w-0 gap-0 overflow-visible rounded-lg border border-neutral-200 py-0 shadow-none ring-0 dark:border-neutral-700" />
            }
        >
            <Collapsible.Trigger className="group flex min-h-12 w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-3 text-left text-sm font-semibold text-foreground hover:bg-accent/30 focus-visible:outline-2 focus-visible:outline-ring">
                {icon && (
                    <span aria-hidden="true" className="flex shrink-0 items-center [&_svg]:size-4">
                        {icon}
                    </span>
                )}
                <span className="min-w-0 flex-1">{title}</span>
                <ChevronDown
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground -rotate-90 transition-transform group-data-panel-open:rotate-0"
                />
            </Collapsible.Trigger>
            <Collapsible.Panel keepMounted className="min-w-0 border-t border-neutral-200 p-3 dark:border-neutral-700">
                {children}
            </Collapsible.Panel>
        </Collapsible.Root>
    );
}
