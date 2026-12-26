import { Collapsible } from '@base-ui/react/collapsible';
import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import type { SidebarSectionKey } from './sidebarSectionStorage';
import { useSidebarSection } from './useSidebarSection';

export function SidebarSection({
    title,
    sectionKey,
    children,
    action,
    className = 'mt-5',
}: {
    title: string;
    sectionKey: SidebarSectionKey;
    children: ReactNode;
    action?: ReactNode;
    className?: string;
}) {
    const [open, handleOpenChange] = useSidebarSection(sectionKey);

    return (
        <Collapsible.Root
            open={open}
            onOpenChange={handleOpenChange}
            render={<section aria-label={title} />}
            className={className}
        >
            <div className="group/heading flex items-center rounded-md hover:bg-accent/70 focus-within:bg-accent/70">
                <Collapsible.Trigger className="group/trigger flex min-w-0 flex-1 cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-left text-xs font-semibold mobile-nav:text-sm text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {title}
                    <ChevronDown
                        aria-hidden="true"
                        className="size-3.5 -rotate-90 opacity-0 transition-[opacity,transform] group-data-panel-open/trigger:rotate-0 group-hover/heading:opacity-100 group-focus-visible/trigger:opacity-100 [@media(hover:none)]:opacity-100"
                    />
                </Collapsible.Trigger>
                {action}
            </div>
            <Collapsible.Panel keepMounted>{children}</Collapsible.Panel>
        </Collapsible.Root>
    );
}
