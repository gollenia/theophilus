import type { ComponentProps } from 'react';
import { cn } from 'cn';

export function ButtonGroup({ className, ...props }: ComponentProps<'div'>) {
    return <div role="group" data-slot="button-group" className={cn('flex w-fit items-stretch *:focus-visible:relative *:focus-visible:z-10 *:data-slot:rounded-r-none [&>[data-slot]:not(:has(~[data-slot]))]:rounded-r-md! [&>[data-slot]~[data-slot]]:rounded-l-none', className)} {...props} />;
}
