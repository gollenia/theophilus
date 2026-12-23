import { Progress as ProgressPrimitive } from '@base-ui/react/progress';
import { cn } from 'cn';
import type { ComponentProps } from 'react';

type ProgressProps = ComponentProps<typeof ProgressPrimitive.Root> & {
    indicatorClassName?: string;
};

export function CircularProgress({ value, className }: { value: number; className?: string }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            fill="none"
            strokeWidth="2"
            className={cn('size-4 shrink-0 -rotate-90 text-black dark:text-white', className)}
        >
            <circle cx="8" cy="8" r="7" className="stroke-neutral-200 dark:stroke-neutral-700" />
            <circle
                cx="8"
                cy="8"
                r="7"
                stroke="currentColor"
                pathLength="100"
                strokeDasharray="100"
                strokeDashoffset={100 - Math.min(100, Math.max(0, value))}
                className="motion-safe:transition-[stroke-dashoffset] motion-safe:duration-300"
            />
        </svg>
    );
}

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
