import assert from 'node:assert/strict';
import { test } from 'node:test';
import { updateInboxAppBadge } from '../../../resources/js/components/workspace/inboxAppBadge.ts';

test('the app badge follows the number of unread inbox items', async () => {
    const calls: (number | 'clear')[] = [];
    const api = {
        setAppBadge: async (count?: number) => {
            if (count !== undefined) calls.push(count);
        },
        clearAppBadge: async () => {
            calls.push('clear');
        },
    };

    await updateInboxAppBadge(3, api);
    await updateInboxAppBadge(1, api);
    await updateInboxAppBadge(0, api);
    await updateInboxAppBadge(undefined, api);

    assert.deepEqual(calls, [3, 1, 'clear']);
});

test('unsupported or unavailable badges do not interrupt the app', async () => {
    await assert.doesNotReject(updateInboxAppBadge(2, {}));
    await assert.doesNotReject(
        updateInboxAppBadge(0, {
            clearAppBadge: async () => {
                throw new Error('Unavailable');
            },
        }),
    );
    await assert.doesNotReject(
        updateInboxAppBadge(2, {
            setAppBadge: async () => {
                throw new Error('Unavailable');
            },
        }),
    );
});
