import assert from 'node:assert/strict';
import { test } from 'node:test';
import { showInboxBrowserNotification } from '../../../resources/js/components/workspace/inboxBrowserNotification.ts';
import { createInboxSoundTracker } from '../../../resources/js/components/workspace/inboxSoundTracker.ts';
import { createInboxTitleIndicator } from '../../../resources/js/components/workspace/inboxTitleIndicator.ts';

test('tab title follows unread count and preserves navigation titles', () => {
    const indicator = createInboxTitleIndicator('Dokument – Theophilus');
    assert.equal(indicator.update('Dokument – Theophilus', true, 2), '(2) Dokument – Theophilus');
    assert.equal(indicator.update('(2) Dokument – Theophilus', true, 3), '(3) Dokument – Theophilus');
    assert.equal(indicator.update('Kalender – Theophilus', true, 3), '(3) Kalender – Theophilus');
    assert.equal(indicator.update('(3) Kalender – Theophilus', false, 3), 'Kalender – Theophilus');
    assert.equal(indicator.update('Kalender – Theophilus', true, 0), 'Kalender – Theophilus');
    assert.equal(indicator.restore('Neue Seite'), 'Neue Seite');
});

test('only new background messages with permission create a notification and open the inbox', () => {
    const notifications: {
        title: string;
        options?: NotificationOptions;
        closed: boolean;
        onclick: (() => void) | null;
    }[] = [];
    class FakeNotification {
        static permission: NotificationPermission = 'granted';
        title: string;
        options?: NotificationOptions;
        closed = false;
        onclick: (() => void) | null = null;
        constructor(title: string, options?: NotificationOptions) {
            this.title = title;
            this.options = options;
            notifications.push(this);
        }
        close() {
            this.closed = true;
        }
    }
    let opened = 0;
    const api = FakeNotification as unknown as typeof Notification;
    const options = {
        body: 'New message',
        notificationApi: api,
        userId: 7,
        itemId: 10,
        onOpen: () => {
            opened++;
        },
    };
    const hasNewMessage = createInboxSoundTracker();
    assert.equal(hasNewMessage(7, 9), false);
    if (hasNewMessage(7, 10)) showInboxBrowserNotification({ ...options, hidden: true });
    if (hasNewMessage(7, 10)) showInboxBrowserNotification({ ...options, hidden: true });
    showInboxBrowserNotification({ ...options, hidden: false });
    FakeNotification.permission = 'denied';
    showInboxBrowserNotification({ ...options, itemId: 11, hidden: true });
    showInboxBrowserNotification({ ...options, notificationApi: undefined, hidden: true });
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].options?.body, 'New message');
    assert.equal(notifications[0].options?.tag, 'inbox-7-10');
    notifications[0].onclick?.();
    assert.equal(notifications[0].closed, true);
    assert.equal(opened, 1);
});

test('browsers requiring a service worker use the fallback', async () => {
    class UnsupportedNotification {
        static permission: NotificationPermission = 'granted';
        constructor() {
            throw new Error('Use service worker');
        }
    }
    let fallbackOptions: NotificationOptions | undefined;
    showInboxBrowserNotification({
        body: 'Neue Nachricht',
        hidden: true,
        notificationApi: UnsupportedNotification as unknown as typeof Notification,
        userId: 1,
        itemId: 2,
        onOpen: () => {},
        fallback: async (options) => {
            fallbackOptions = options;
        },
    });
    assert.equal(fallbackOptions?.body, 'Neue Nachricht');
    assert.equal(fallbackOptions?.tag, 'inbox-1-2');
});
