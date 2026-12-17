type BadgeApi = Pick<Navigator, 'setAppBadge' | 'clearAppBadge'>;

export async function updateInboxAppBadge(unreadCount: unknown, badgeApi: Partial<BadgeApi>): Promise<void> {
    if (typeof unreadCount !== 'number' || !Number.isSafeInteger(unreadCount) || unreadCount < 0) return;

    try {
        if (unreadCount === 0) {
            await badgeApi.clearAppBadge?.();
        } else {
            await badgeApi.setAppBadge?.(unreadCount);
        }
    } catch {
        // Badge support depends on the browser and operating system.
    }
}
