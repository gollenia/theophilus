import { router, usePage } from '@inertiajs/react';
import i18n from 'i18next';
import { useEffect } from 'react';
import { backgroundRefresh } from '@/lib/background-refresh';
import { realtime } from '@/lib/realtime';
import { index as inboxIndex } from '@/routes/inbox';
import { showInboxBrowserNotification } from './inboxBrowserNotification';
import { inboxPageRefreshProps, inboxSidebarRefreshProps } from './inboxRefreshProps';
import { createInboxSoundTracker } from './inboxSoundTracker';

const hasNewMessage = createInboxSoundTracker();

function notify(userId: number, itemId: number) {
    if (!hasNewMessage(userId, itemId)) return;
    showInboxBrowserNotification({
        hidden: document.hidden,
        body: i18n.t('library:notificationBody'),
        notificationApi: typeof Notification === 'undefined' ? undefined : Notification,
        userId,
        itemId,
        onOpen: () => {
            window.focus();
            router.visit(inboxIndex.url());
        },
        fallback: async (options) => {
            if (!('serviceWorker' in navigator)) return;
            const registration = await navigator.serviceWorker.getRegistration();
            if (registration?.active) await registration.showNotification('Theophilus', options);
        },
    });
    const sound = new Audio('/sounds/inbox-notification.mp3');
    void sound.play().catch(() => {
        // Browsers can block audio until the user interacts with the page.
    });
}

export function useInboxSound() {
    const page = usePage<{
        auth: { user: { id: number } | null };
        inboxLatestUnreadId: number;
    }>();
    const { auth, inboxLatestUnreadId } = page.props;
    const userId = auth.user?.id;

    useEffect(() => {
        if (userId === undefined || typeof inboxLatestUnreadId !== 'number') return;
        notify(userId, inboxLatestUnreadId);
    }, [userId, inboxLatestUnreadId]);

    useEffect(() => {
        if (!('serviceWorker' in navigator)) return;
        function openInbox(event: MessageEvent) {
            if (event.data?.type === 'OPEN_INBOX_FROM_NOTIFICATION') router.visit(inboxIndex.url());
        }
        navigator.serviceWorker.addEventListener('message', openInbox);
        return () => navigator.serviceWorker.removeEventListener('message', openInbox);
    }, []);

    useEffect(() => {
        if (userId === undefined || !realtime) return;
        const channel = realtime.private(`App.Models.User.${userId}`);
        const onMessage = ({ itemId }: { itemId: number }) => {
            if (typeof itemId !== 'number') return;
            notify(userId, itemId);
            router.reload({
                ...backgroundRefresh(),
                only: page.component === 'inbox/index' ? inboxPageRefreshProps : inboxSidebarRefreshProps,
            });
        };
        channel.listen('InboxItemCreated', onMessage);
        return () => {
            channel.stopListening('InboxItemCreated', onMessage);
        };
    }, [userId, page.component]);
}
