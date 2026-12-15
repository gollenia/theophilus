import { Progress as ProgressPrimitive } from '@base-ui/react/progress';
import { cn } from 'cn';
import type { ComponentProps } from 'react';

type ProgressProps = ComponentProps<typeof ProgressPrimitive.Root> & {
    indicatorClassName?: string;
};

export function Progress({ className, indicatorClassName, ...props }: ProgressProps) {
    return (
        <ProgressPrimitive.Root className={cn('w-full', className)} {...props}>
            <ProgressPrimitive.Track className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <ProgressPrimitive.Indicator
                    className={cn('h-full rounded-full bg-primary transition-[width] duration-300', indicatorClassName)}
                />
            </ProgressPrimitive.Track>
        </ProgressPrimitive.Root>
    );
}
