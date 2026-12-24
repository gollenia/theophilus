import { test } from 'node:test';
import assert from 'node:assert/strict';
import { availableViewPresentation, readViewPresentation, saveViewPresentation } from '../../../resources/js/components/views/viewPresentation.ts';

test('restores the last selected view independently for each collection', () => {
    const values = new Map<string, string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
    saveViewPresentation(storage, 'workspace:1', 'board');
    saveViewPresentation(storage, 'workspace:list', 'list');
    assert.equal(readViewPresentation(storage, 'workspace:list'), 'list');
    assert.equal(availableViewPresentation('list', ['table', 'list']), 'list');
    assert.equal(availableViewPresentation('list', ['table']), 'table');
    saveViewPresentation(storage, 'workspace:2', 'cards');

    assert.equal(readViewPresentation(storage, 'workspace:1'), 'board');
    assert.equal(readViewPresentation(storage, 'workspace:2'), 'cards');
    saveViewPresentation(storage, 'workspace:calendar', 'calendar');
    assert.equal(readViewPresentation(storage, 'workspace:calendar'), 'calendar');
    saveViewPresentation(storage, 'workspace:gantt', 'gantt');
    assert.equal(readViewPresentation(storage, 'workspace:gantt'), 'gantt');
    assert.equal(readViewPresentation(storage, 'workspace:3'), 'table');
    saveViewPresentation(storage, 'workspace:1', 'table');
    assert.equal(readViewPresentation(storage, 'workspace:1'), 'table');
});

test('falls back to the table for invalid, unavailable, or inaccessible saved views', () => {
    const storage = { getItem: () => 'invalid', setItem: () => { throw new Error('unavailable'); } };
    assert.equal(readViewPresentation(storage, 'collection'), 'table');
    assert.equal(readViewPresentation({ ...storage, getItem: () => 'feed' }, 'collection'), 'table');
    assert.equal(readViewPresentation({ ...storage, getItem: () => { throw new Error('unavailable'); } }, 'collection'), 'table');
    assert.doesNotThrow(() => saveViewPresentation(storage, 'collection', 'board'));
    assert.equal(availableViewPresentation('board', ['table', 'cards']), 'table');
    assert.equal(availableViewPresentation('cards', ['table', 'cards']), 'cards');
    assert.equal(availableViewPresentation('gantt', ['table', 'gantt']), 'gantt');
});

test('restores a dashboard only while the view is available', () => {
    const saved = readViewPresentation({ getItem: () => 'dashboard' }, 'collection');
    assert.equal(saved, 'dashboard');
    assert.equal(availableViewPresentation(saved, ['table', 'dashboard']), 'dashboard');
    assert.equal(availableViewPresentation(saved, ['table']), 'table');
});
