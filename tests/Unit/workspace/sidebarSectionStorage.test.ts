import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    readSidebarSectionOpen,
    writeSidebarSectionOpen,
} from '../../../resources/js/components/workspace/sidebarSectionStorage.ts';

test('stores each sidebar section independently and restores it on a later read', () => {
    const values = new Map<string, string>();
    const storage = {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => {
            values.set(key, value);
        },
    };

    assert.equal(readSidebarSectionOpen(storage, 'documents'), true);
    writeSidebarSectionOpen(storage, 'documents', false);
    assert.equal(readSidebarSectionOpen(storage, 'documents'), false);
    assert.equal(readSidebarSectionOpen(storage, 'extras'), true);
    writeSidebarSectionOpen(storage, 'extras', false);
    writeSidebarSectionOpen(storage, 'documents', true);
    assert.equal(readSidebarSectionOpen(storage, 'documents'), true);
    assert.equal(readSidebarSectionOpen(storage, 'extras'), false);
});

test('defaults to open and does not throw when browser storage is blocked', () => {
    const storage = {
        getItem: () => {
            throw new Error('blocked');
        },
        setItem: () => {
            throw new Error('blocked');
        },
    };
    assert.equal(readSidebarSectionOpen(storage, 'favorites'), true);
    assert.doesNotThrow(() => writeSidebarSectionOpen(storage, 'favorites', false));
});
