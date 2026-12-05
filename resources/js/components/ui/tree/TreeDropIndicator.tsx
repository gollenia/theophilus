'use client';

import { cn } from 'cn';

interface TreeDropIndicatorProps {
    depth: number;
    indentationWidth: number;
    position?: 'before' | 'after';
    className?: string;
}

export function TreeDropIndicator({ depth, indentationWidth, position = 'after', className }: TreeDropIndicatorProps) {
    return (
        <div
            data-slot="tree-drop-indicator"
            className={cn(
                'pointer-events-none absolute right-0 z-20 h-0.5 rounded-full bg-primary',
                position === 'before' ? 'top-0' : 'bottom-0',
                className,
            )}
            style={{
                left: depth * indentationWidth,
            }}
        />
    );
}
