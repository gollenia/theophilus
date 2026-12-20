import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    formatTimer,
    readingProgress,
    timerDisplaySeconds,
    timerElapsed,
} from '../../../resources/js/components/editor/static/presentation-time.ts';

const stopwatch = { mode: 'stopwatch' as const, duration: 60_000, elapsed: 4500, startedAt: 10_000 };
const countdown = { mode: 'countdown' as const, duration: 60_000, elapsed: 4500, startedAt: 10_000 };

test('measures elapsed time from the actual clock and preserves paused time', () => {
    assert.equal(timerElapsed(stopwatch, 20_000), 14_500);
    assert.equal(timerElapsed({ ...stopwatch, startedAt: null }, 200_000), 4500);
    assert.equal(timerDisplaySeconds(stopwatch, 20_000), 14);
    assert.equal(timerElapsed(stopwatch, 5000), 4500);
});

test('counts down to zero and never becomes negative', () => {
    assert.equal(timerDisplaySeconds(countdown, 20_000), 46);
    assert.equal(timerDisplaySeconds(countdown, 100_000), 0);
    assert.equal(timerElapsed(countdown, 100_000), 60_000);
});

test('formats minutes and hours clearly', () => {
    assert.equal(formatTimer(0), '00:00');
    assert.equal(formatTimer(65), '01:05');
    assert.equal(formatTimer(3665), '1:01:05');
});

test('reports clamped reading progress and treats a fully visible document as complete', () => {
    assert.equal(readingProgress(0, 1000, 500), 0);
    assert.equal(readingProgress(250, 1000, 500), 50);
    assert.equal(readingProgress(1000, 1000, 500), 100);
    assert.equal(readingProgress(-10, 1000, 500), 0);
    assert.equal(readingProgress(0, 500, 500), 100);
});
