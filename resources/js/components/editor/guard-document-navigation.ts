import { router } from '@inertiajs/react';
import { isSafeDocumentRefresh } from './document-navigation.ts';

export function guardDocumentNavigation(hasChanges: () => boolean, ask: () => Promise<boolean>) {
    const approved = new WeakSet<object>();
    let pending = false;
    let disposed = false;
    const stop = router.on('before', (event) => {
        const { visit } = event.detail;
        if (event.defaultPrevented || visit.prefetch || approved.delete(visit)) return;
        if (isSafeDocumentRefresh(visit, window.location.href) || (!pending && !hasChanges())) return;

        // Inertia requires a synchronous veto. Resume just the confirmed visit.
        event.preventDefault();
        if (pending) return;
        pending = true;
        void ask().then((accepted) => {
            pending = false;
            if (!accepted || disposed) return;
            router.visit(visit.url, {
                ...visit,
                // The caller's onBefore already ran on the first attempt.
                onBefore: (replay) => {
                    approved.add(replay);
                },
            });
        });
    });
    return () => {
        disposed = true;
        stop();
    };
}
