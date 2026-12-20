import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    isSafeDocumentRefresh,
    navigateAfterDocumentSave,
} from '../../../resources/js/components/editor/document-navigation.ts';
import { inboxSidebarRefreshProps } from '../../../resources/js/components/workspace/inboxRefreshProps.ts';

const current = 'https://example.test/workspaces/w/articles/1?view=full';
const background = {
    url: new URL(current),
    method: 'get',
    preserveState: true,
    only: inboxSidebarRefreshProps,
};

test('allows background sidebar refreshes without treating them as navigation', () => {
    assert.equal(isSafeDocumentRefresh(background, current), true);
    assert.equal(isSafeDocumentRefresh({ ...background, only: ['inboxLatestUnreadId'] }, current), true);
    assert.equal(isSafeDocumentRefresh({ ...background, only: ['propertyInspector'] }, current), true);
    assert.equal(isSafeDocumentRefresh({ ...background, only: ['auth'] }, current), true);
    assert.equal(isSafeDocumentRefresh({ ...background, only: ['googleCalendarConnected'] }, current), true);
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
        { ...background, only: [...inboxSidebarRefreshProps, 'document'] },
    ]) {
        assert.equal(isSafeDocumentRefresh(visit, current), false);
    }
});

test('waits for pending saves before opening an internal link and stays put if saving fails', async () => {
    let finishSave: (success: boolean) => void = () => {};
    let visits = 0;
    const pending = new Promise<boolean>((resolve) => {
        finishSave = resolve;
    });
    const navigation = navigateAfterDocumentSave(
        () => pending,
        () => {
            visits++;
        },
    );
    assert.equal(visits, 0);
    finishSave(true);
    assert.equal(await navigation, true);
    assert.equal(visits, 1);
    assert.equal(
        await navigateAfterDocumentSave(
            async () => false,
            () => {
                visits++;
            },
        ),
        false,
    );
    assert.equal(visits, 1);
    assert.equal(
        await navigateAfterDocumentSave(null, () => {
            visits++;
        }),
        true,
    );
    assert.equal(visits, 2);
});
