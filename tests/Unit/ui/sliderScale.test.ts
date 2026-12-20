import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sliderTicks } from '../../../resources/js/components/ui/slider-scale.ts';

test('ticks respect the slider range and fractional step', () => {
    assert.deepEqual(sliderTicks(-0.2, 0.4, 0.2, true), [-0.2, 0, 0.2, 0.4]);
    assert.deepEqual(sliderTicks(5, 35, 1, [35, 5, 20, 20, 40]), [5, 20, 35]);
    assert.deepEqual(sliderTicks(0, 10, 1, false), []);
});

test('large ranges produce a bounded number of marks', () => {
    const ticks = sliderTicks(0, 1000000, 1, true);
    assert.ok(ticks.length <= 102);
    assert.equal(ticks[0], 0);
    assert.equal(ticks[ticks.length - 1], 1000000);
    assert.deepEqual(sliderTicks(0, 10, 0, true), []);
});
