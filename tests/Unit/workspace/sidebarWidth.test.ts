import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultSidebarWidth, maxSidebarWidth, minSidebarWidth, readSidebarWidth, writeSidebarWidth } from '../../../resources/js/components/workspace/sidebarWidth.ts';

test('persists and restores the sidebar width within the permitted bounds', () => {
    let value: string | null = null;
    const storage = { getItem: () => value, setItem: (_key: string, next: string) => { value = next; } };

    assert.equal(readSidebarWidth(storage), defaultSidebarWidth);
    writeSidebarWidth(storage, 380);
    assert.equal(readSidebarWidth(storage), 380);
    writeSidebarWidth(storage, 9999);
    assert.equal(readSidebarWidth(storage), maxSidebarWidth);
    value = '10';
    assert.equal(readSidebarWidth(storage), minSidebarWidth);
    value = 'invalid';
    assert.equal(readSidebarWidth(storage), defaultSidebarWidth);
});

test('uses the default and remains usable when storage is blocked', () => {
    const storage = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };

    assert.equal(readSidebarWidth(storage), defaultSidebarWidth);
    assert.doesNotThrow(() => writeSidebarWidth(storage, 300));
});
