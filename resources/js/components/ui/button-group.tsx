import { cn } from 'cn';
import type { ComponentProps } from 'react';

export function ButtonGroup({ className, ...props }: ComponentProps<'div'>) {
    return (
        // biome-ignore lint/a11y/useSemanticElements: Button groups are not necessarily form fields.
        <div
            role="group"
            data-slot="button-group"
            className={cn(
                'flex w-fit items-stretch *:focus-visible:relative *:focus-visible:z-10 *:data-slot:rounded-r-none [&>[data-slot]:not(:has(~[data-slot]))]:rounded-r-md! [&>[data-slot]~[data-slot]]:rounded-l-none',
                className,
            )}
            {...props}
        />
    );
}
