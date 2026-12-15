import { router, usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import { realtime } from '@/lib/realtime';
import { createInboxSoundTracker } from './inboxSoundTracker';

const hasNewMessage = createInboxSoundTracker();

function notify(userId: number, itemId: number) {
    if (!hasNewMessage(userId, itemId)) return;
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
        if (userId === undefined || !realtime) return;
        const channel = realtime.private(`App.Models.User.${userId}`);
        const onMessage = ({ itemId }: { itemId: number }) => {
            if (typeof itemId !== 'number') return;
            notify(userId, itemId);
            router.reload({
                only:
                    page.component === 'inbox/index'
                        ? [
                              'inboxUnreadCount',
                              'inboxLatestUnreadId',
                              'items',
                              'selected',
                              'sharedArticles',
                              'sharedWorkspaces',
                              'ownedWorkspaces',
                          ]
                        : [
                              'inboxUnreadCount',
                              'inboxLatestUnreadId',
                              'sharedArticles',
                              'sharedWorkspaces',
                              'ownedWorkspaces',
                          ],
            });
        };
        channel.listen('InboxItemCreated', onMessage);
        return () => {
            channel.stopListening('InboxItemCreated', onMessage);
        };
    }, [userId, page.component]);
}
