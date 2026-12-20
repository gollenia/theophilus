import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInboxSoundTracker } from '../../../resources/js/components/workspace/inboxSoundTracker.ts';

test('only new unread messages trigger the sound', () => {
    const hasNewMessage = createInboxSoundTracker();
    assert.equal(hasNewMessage(1, 5), false);
    assert.equal(hasNewMessage(1, 5), false);
    assert.equal(hasNewMessage(1, 6), true);
    assert.equal(hasNewMessage(1, 0), false);
    assert.equal(hasNewMessage(1, 6), false);
    assert.equal(hasNewMessage(1, 7), true);
});

test('switching users establishes a new baseline', () => {
    const hasNewMessage = createInboxSoundTracker();
    assert.equal(hasNewMessage(1, 5), false);
    assert.equal(hasNewMessage(2, 20), false);
    assert.equal(hasNewMessage(2, 21), true);
});
