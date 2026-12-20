import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coverFocus, coverObjectPosition, focusFromPoint } from '../../../resources/js/components/article/coverFocus.ts';

test('focus selection uses the full preview and clamps clicks at the image edges', () => {
    const bounds = { left: 10, top: 20, width: 200, height: 100 };
    assert.deepEqual(focusFromPoint(60, 95, bounds), { x: 25, y: 75 });
    assert.deepEqual(focusFromPoint(-10, 140, bounds), { x: 0, y: 100 });
    assert.equal(focusFromPoint(10, 10, { ...bounds, width: 0 }), null);
    assert.deepEqual(coverFocus(null, undefined), { x: 50, y: 50 });
});

test('cropped images center the focal point when the crop permits it', () => {
    assert.equal(
        coverObjectPosition({ width: 1000, height: 500 }, { width: 200, height: 200 }, { x: 50, y: 50 }),
        '50% 50%',
    );
    assert.equal(
        coverObjectPosition({ width: 1000, height: 500 }, { width: 200, height: 200 }, { x: 75, y: 20 }),
        '100% 50%',
    );
    assert.equal(
        coverObjectPosition({ width: 500, height: 1000 }, { width: 200, height: 200 }, { x: 20, y: 25 }),
        '50% 0%',
    );
    assert.equal(
        coverObjectPosition({ width: 1000, height: 500 }, { width: 1000, height: 500 }, { x: 90, y: 10 }),
        '50% 50%',
    );
});
