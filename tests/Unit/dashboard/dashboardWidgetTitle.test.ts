import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveWidgetTitle } from '../../../resources/js/components/dashboard/widgetTitleUtils.ts';

test('a custom widget title takes precedence over its default', () => {
    assert.equal(resolveWidgetTitle('  Meine Sammlung  ', 'Sammlung'), 'Meine Sammlung');
});

test('empty widget titles use the current default', () => {
    for (const title of [undefined, null, '', '   ']) {
        assert.equal(resolveWidgetTitle(title, 'Sammlung A'), 'Sammlung A');
        assert.equal(resolveWidgetTitle(title, 'Sammlung B'), 'Sammlung B');
    }
});
