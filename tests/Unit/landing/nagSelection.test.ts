import assert from 'node:assert/strict';
import { test } from 'node:test';
import { selectNagScreen } from '../../../resources/js/components/landing/nag-selection.ts';

test('occasionally selects the countdown and avoids showing it twice in a row', () => {
    assert.deepEqual(
        selectNagScreen(4, null, () => 0),
        { kind: 'countdown' },
    );
    assert.deepEqual(
        selectNagScreen(4, { kind: 'countdown' }, () => 0),
        { kind: 'offer', index: 0 },
    );
});

test('random offers skip the previous offer without excluding the other options', () => {
    assert.deepEqual(
        selectNagScreen(4, { kind: 'offer', index: 1 }, () => 0.3),
        { kind: 'offer', index: 0 },
    );
    assert.deepEqual(
        selectNagScreen(4, { kind: 'offer', index: 1 }, () => 0.5),
        { kind: 'offer', index: 2 },
    );
    assert.deepEqual(
        selectNagScreen(4, { kind: 'offer', index: 1 }, () => 0.99),
        { kind: 'offer', index: 3 },
    );
});
