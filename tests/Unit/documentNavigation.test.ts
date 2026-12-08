import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSafeDocumentRefresh } from '../../resources/js/components/editor/document-navigation.ts';

const current = 'https://example.test/workspaces/w/articles/1?view=full';
const background = {
    url: new URL(current),
    method: 'get',
    preserveState: true,
    only: ['inboxUnreadCount', 'sharedArticles', 'sharedWorkspaces', 'ownedWorkspaces'],
};

test('allows background sidebar refreshes without treating them as navigation', () => {
    assert.equal(isSafeDocumentRefresh(background, current), true);
    assert.equal(isSafeDocumentRefresh({ ...background, only: ['propertyInspector'] }, current), true);
});

test('keeps unsaved changes protected on navigation and document refreshes', () => {
    for (const visit of [
        { ...background, url: new URL('https://example.test/workspaces/w/articles/2?view=full') },
        { ...background, url: new URL('https://other.test/workspaces/w/articles/1?view=full') },
        { ...background, url: new URL('https://example.test/workspaces/w/articles/1?view=other') },
        { ...background, method: 'post' },
        { ...background, preserveState: false },
        { ...background, only: [] },
        { ...background, only: ['document'] },
        { ...background, only: ['inboxUnreadCount', 'document'] },
    ]) {
        assert.equal(isSafeDocumentRefresh(visit, current), false);
    }
});
