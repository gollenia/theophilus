import type { ReactNode } from 'react';

export function WidgetHeader({ children, divider = true }: { children: ReactNode; divider?: boolean }) {
    return (
        <div
            className={`relative flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-3 ${divider ? 'border-b border-inherit' : ''}`}
        >
            {children}
        </div>
    );
}
