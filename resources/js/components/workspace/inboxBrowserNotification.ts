type NotificationConstructor = Pick<typeof Notification, 'permission'> & {
    new (title: string, options?: NotificationOptions): Notification;
};

export function showInboxBrowserNotification({
    hidden,
    notificationApi,
    userId,
    itemId,
    onOpen,
    fallback,
}: {
    hidden: boolean;
    notificationApi?: NotificationConstructor;
    userId: number;
    itemId: number;
    onOpen: () => void;
    fallback?: (options: NotificationOptions) => Promise<void>;
}): void {
    if (!hidden || !notificationApi || notificationApi.permission !== 'granted') return;
    const options: NotificationOptions = {
        body: 'Du hast eine neue Nachricht im Posteingang.',
        icon: '/apple-touch-icon.png',
        tag: `inbox-${userId}-${itemId}`,
        data: { type: 'theophilus-inbox' },
    };
    try {
        const notification = new notificationApi('Theophilus', options);
        notification.onclick = () => {
            notification.close();
            onOpen();
        };
    } catch {
        void fallback?.(options).catch(() => {
            // Notification availability depends on the browser and operating system.
        });
    }
}
