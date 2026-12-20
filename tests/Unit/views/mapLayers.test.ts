import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapStyles, resolveMapStyle } from '../../../resources/js/components/map/mapStyles.ts';

test('restores the five supported map styles', () => {
    for (const style of ['street', 'hiking', 'winter', 'summer', 'cycling'] as const) {
        assert.equal(resolveMapStyle(style), style);
        assert.equal(mapStyles[style].url, `https://styles.maptoolkit.org/${style}.json`);
    }
});

test('falls back to street for old, invalid, or missing selections', () => {
    for (const value of ['terrain', 'simple', 'standard', 'obsolete', 'toString', null]) {
        assert.equal(resolveMapStyle(value), 'street');
    }
});
