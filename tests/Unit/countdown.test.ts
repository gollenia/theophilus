import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countdownParts, formatCountdownDate } from '../../resources/js/components/dashboard/countdown.ts';

test('calculates remaining days, hours, minutes and seconds', () => {
    assert.deepEqual(countdownParts(90061000, 0), { days: 1, hours: 1, minutes: 1, seconds: 1 });
    assert.deepEqual(countdownParts(1, 0), { days: 0, hours: 0, minutes: 0, seconds: 1 });
});

test('marks reached and invalid targets without negative values', () => {
    assert.equal(countdownParts(1000, 1000), null);
    assert.equal(countdownParts(1000, 1001), null);
    assert.equal(countdownParts(Number.NaN, 0), null);
});

test('formats dates and times, keeping an all-day calendar date independent of the viewer timezone', () => {
    const local = new Date(2026, 11, 16, 14, 30);
    assert.equal(formatCountdownDate(local, true), '16.12.2026');
    assert.equal(formatCountdownDate(local, false), '16.12.2026, 14:30');
    assert.equal(formatCountdownDate(new Date('2026-07-14T22:00:00Z'), true, '2026-07-15'), '15.07.2026');
});
