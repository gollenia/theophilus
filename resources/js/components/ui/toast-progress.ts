import { createElement, type ReactNode } from 'react';
import { type ExternalToast, toast } from 'sonner';

export type ProgressToastOptions = Omit<ExternalToast, 'description'> & {
    title: string;
    progress: number | null;
    description?: ReactNode;
};

/** Creates or updates a toast using real progress reported by the caller. */
export function progressToast({ title, progress, description, duration = Infinity, ...options }: ProgressToastOptions) {
    const value =
        typeof progress === 'number' && Number.isFinite(progress) ? Math.min(100, Math.max(0, progress)) : null;
    return toast(title, {
        ...options,
        duration,
        description: createElement(
            'div',
            { className: 'mt-1 flex w-full flex-col gap-1.5' },
            description && createElement('span', null, description),
            createElement('progress', {
                'aria-label': title,
                className: 'h-1.5 w-full accent-primary',
                max: 100,
                value: value ?? undefined,
            }),
            value !== null &&
                createElement('span', { className: 'text-xs text-muted-foreground' }, `${Math.round(value)} %`),
        ),
    });
}

/** Replaces an existing progress toast and clears progress-specific options. */
export function completeProgressToast(
    id: string | number,
    title: string,
    { variant = 'success', duration = 4000, ...options }: Omit<ExternalToast, 'id'> & { variant?: 'success' | 'error' },
) {
    return toast[variant](title, {
        id,
        duration,
        description: undefined,
        action: undefined,
        cancel: undefined,
        ...options,
    });
}
