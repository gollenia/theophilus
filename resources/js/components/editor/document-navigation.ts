import { inboxSidebarRefreshProps } from '../workspace/inboxRefreshProps.ts';

const backgroundProperties = new Set([
    ...inboxSidebarRefreshProps,
    'articles',
    'auth',
    'googleCalendarConnected',
    'propertyInspector',
    'canEditDocument',
    'canEditCoverImage',
]);

export async function navigateAfterDocumentSave(
    flushPending: (() => Promise<boolean>) | null,
    navigate: () => void,
): Promise<boolean> {
    if (flushPending && !(await flushPending())) return false;
    navigate();
    return true;
}

export function isSafeDocumentRefresh(
    visit: { url: URL; method: string; preserveState: unknown; only: string[] },
    currentUrl: string,
): boolean {
    const current = new URL(currentUrl);
    return (
        visit.method === 'get' &&
        visit.preserveState === true &&
        visit.url.origin === current.origin &&
        visit.url.pathname === current.pathname &&
        visit.url.search === current.search &&
        visit.only.length > 0 &&
        visit.only.every((property) => backgroundProperties.has(property))
    );
}
