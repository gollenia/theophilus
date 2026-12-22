import assert from 'node:assert/strict';
import test from 'node:test';
import { settingsNavigationItems } from '../../../resources/js/components/workspace/settingsNavigationItems.ts';

test('administrators can reach personal integrations and user administration from settings', () => {
    const sections = settingsNavigationItems(true);
    assert.deepEqual(
        sections.flatMap((section) => section.items.map((item) => item.id)),
        ['profile', 'calendar', 'openai', 'mcp', 'users', 'smtp', 'about'],
    );
    assert.equal(sections.find((section) => section.labelKey === 'system')?.items[0].id, 'users');
});

test('non-administrators see integrations without the user administration link', () => {
    const sections = settingsNavigationItems(false);
    const ids = sections.flatMap((section) => section.items.map((item) => item.id));
    assert.ok(ids.includes('calendar'));
    assert.ok(ids.includes('openai'));
    assert.ok(ids.includes('mcp'));
    assert.ok(!ids.includes('users'));
    assert.ok(!ids.includes('smtp'));
    assert.equal(ids.at(-1), 'about');
});
