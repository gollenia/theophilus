import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDuration, parseDuration, safeWebUrl } from '../../../resources/js/components/views/table/propertyFormatting.ts';

test('durations use hours and minutes without wrapping at 24 hours', () => {
    assert.equal(parseDuration('1:30'), 90);
    assert.equal(formatDuration(90), '1:30');
    assert.equal(formatDuration(1500), '25:00');
    assert.equal(parseDuration(''), null);
    assert.equal(parseDuration('1:60'), undefined);
    assert.equal(parseDuration('-1:30'), undefined);
});

test('web links only allow http and https', () => {
    assert.equal(safeWebUrl('https://example.org/a'), 'https://example.org/a');
    assert.equal(safeWebUrl('javascript:alert(1)'), null);
    assert.equal(safeWebUrl('not a url'), null);
});
