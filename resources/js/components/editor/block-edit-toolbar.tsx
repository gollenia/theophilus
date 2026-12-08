import { cn } from 'cn';
import type { ComponentProps, ReactNode } from 'react';
import { ButtonGroup } from '@/components/ui/button-group';

interface BlockEditToolbarProps extends ComponentProps<'div'> {
    actions: ReactNode;
    actionLabel: string;
    active?: boolean;
}

export function BlockEditToolbar({
    actions,
    actionLabel,
    active = false,
    children,
    className,
    ...props
}: BlockEditToolbarProps) {
    return (
        <div className={cn('group/block-edit relative', className)} {...props}>
            {children}
            {actions && (
                <ButtonGroup
                    aria-label={actionLabel}
                    contentEditable={false}
                    className={cn(
                        'absolute top-2 right-2 z-10 rounded-md bg-background/90 opacity-0 shadow-sm transition-opacity group-hover/block-edit:opacity-100 group-focus-within/block-edit:opacity-100 [@media(hover:none)]:opacity-100 [&>[data-slot=button]]:h-7 [&>[data-slot=button]]:text-xs [&_svg]:size-3.5',
                        active && 'opacity-100',
                    )}
                >
                    {actions}
                </ButtonGroup>
            )}
        </div>
    );
}
