import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calloutColors, resolveCalloutColor } from '../../../resources/js/components/editor/callout-colors.ts';

test('resolves saved callout colors to the new matching palette', () => {
    for (const [previous, expected] of [
        ['color-mix(in srgb, #ef4444 14%, var(--background))', 'bg-rose-100 text-rose-900'],
        ['color-mix(in srgb, #f97316 14%, var(--background))', 'bg-orange-100 text-orange-900'],
        ['color-mix(in srgb, #eab308 18%, var(--background))', 'bg-amber-100 text-amber-900'],
        ['color-mix(in srgb, #22c55e 14%, var(--background))', 'bg-lime-100 text-lime-900'],
        ['color-mix(in srgb, #3b82f6 14%, var(--background))', 'bg-sky-100 text-sky-900'],
        ['color-mix(in srgb, #a855f7 14%, var(--background))', 'bg-purple-100 text-purple-900'],
        ['color-mix(in srgb, #ec4899 14%, var(--background))', 'bg-rose-100 text-rose-900'],
    ]) {
        assert.ok(resolveCalloutColor(previous)?.className.startsWith(`${expected} `));
    }
    assert.equal(calloutColors.length, 18);
    assert.ok(resolveCalloutColor('sky')?.className.startsWith('bg-sky-100 text-sky-900 '));
    assert.equal(resolveCalloutColor('#abcdef'), undefined);
    assert.equal(resolveCalloutColor(null), undefined);
});
