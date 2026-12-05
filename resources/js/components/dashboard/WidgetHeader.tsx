import type { ReactNode } from 'react';

export function WidgetHeader({ children, divider = true }: { children: ReactNode; divider?: boolean }) {
    return (
        <div
            className={`flex shrink-0 items-center justify-between gap-2 px-4 py-3 ${divider ? 'border-b border-neutral-300 dark:border-border' : ''}`}
        >
            {children}
        </div>
    );
}
