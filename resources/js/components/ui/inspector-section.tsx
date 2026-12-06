import { Collapsible } from '@base-ui/react/collapsible';
import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

export function InspectorSection({
    title,
    icon,
    children,
    defaultOpen = true,
}: {
    title: string;
    icon?: ReactNode;
    children: ReactNode;
    defaultOpen?: boolean;
}) {
    return (
        <Collapsible.Root defaultOpen={defaultOpen} render={<section />}>
            <Collapsible.Trigger className="group -mx-4 flex w-[calc(100%+2rem)] cursor-pointer items-center gap-2 border-y border-neutral-300 px-4 py-2 text-left text-sm font-semibold text-foreground hover:bg-accent/70 focus-visible:outline-2 focus-visible:outline-ring">
                {icon && (
                    <span aria-hidden="true" className="flex shrink-0 items-center [&_svg]:size-4">
                        {icon}
                    </span>
                )}
                <span className="min-w-0 flex-1">{title}</span>
                <ChevronDown
                    aria-hidden="true"
                    className="size-4 -rotate-90 transition-transform group-data-panel-open:rotate-0"
                />
            </Collapsible.Trigger>
            <Collapsible.Panel keepMounted className="pt-1 pb-4">
                {children}
            </Collapsible.Panel>
        </Collapsible.Root>
    );
}
