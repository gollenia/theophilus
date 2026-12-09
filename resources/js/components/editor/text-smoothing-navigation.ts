import { router } from '@inertiajs/react';

type Target = { workspace: string; article: number; url: string };
let pending: Target | null = null;
const eventName = 'theophilus:smooth-document';

export function takePendingSmoothing(workspace: string, article: number): boolean {
    if (!pending || pending.workspace !== workspace || pending.article !== article) return false;
    pending = null;
    return true;
}

export function listenForSmoothing(listener: () => void): () => void {
    window.addEventListener(eventName, listener);
    return () => window.removeEventListener(eventName, listener);
}

export function requestDocumentSmoothing(target: Target): void {
    pending = target;
    window.dispatchEvent(new Event(eventName));
    if (!pending) return;
    router.visit(target.url, {
        onSuccess: () => window.dispatchEvent(new Event(eventName)),
        onCancel: () => {
            if (pending === target) pending = null;
        },
        onError: () => {
            if (pending === target) pending = null;
        },
    });
}
