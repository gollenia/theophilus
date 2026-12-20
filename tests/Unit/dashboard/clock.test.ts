import assert from 'node:assert/strict';
import test from 'node:test';
import { formatClockTime } from '../../../resources/js/components/dashboard/widgets/clock/clock.ts';

test('the clock shows local hours, minutes and seconds in 24-hour format', () => {
    assert.equal(formatClockTime(new Date(2026, 11, 20, 0, 3, 5)), '00:03:05');
    assert.equal(formatClockTime(new Date(2026, 11, 20, 13, 42, 59)), '13:42:59');
    assert.equal(formatClockTime(new Date(2026, 11, 20, 23, 59, 59)), '23:59:59');
});
