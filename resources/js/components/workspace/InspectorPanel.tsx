import { cn } from 'cn';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';

export function InspectorPanel({
    title,
    onClose,
    children,
}: {
    title?: string;
    onClose: () => void;
    children: ReactNode;
}) {
    const label = title ?? 'Inspector';
    const closeLabel = title ? 'Details schließen' : 'Inspector schließen';
    return (
        <>
            <button
                type="button"
                aria-label={closeLabel}
                tabIndex={-1}
                className={cn('fixed inset-0 z-30 bg-black/30', title ? 'lg:hidden' : 'md:hidden')}
                onClick={onClose}
            />
            <aside
                aria-label={label}
                className={cn(
                    'fixed top-2 right-2 z-40 flex h-[calc(100dvh-1rem)] max-w-[calc(100vw-1rem)] shrink-0 flex-col self-start overflow-hidden rounded-2xl border border-neutral-300 bg-neutral-100 shadow-lg dark:border-neutral-700 dark:bg-neutral-900',
                    title
                        ? 'w-96 motion-safe:animate-in motion-safe:slide-in-from-right-4 lg:sticky lg:my-2 lg:mr-2 lg:shadow-none'
                        : 'w-[340px] md:sticky md:my-2 md:mr-2 md:shadow-none',
                )}
            >
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                    <h2 className="truncate font-semibold">{label}</h2>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={closeLabel} onClick={onClose}>
                        <X />
                    </Button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">{children}</div>
            </aside>
        </>
    );
}
