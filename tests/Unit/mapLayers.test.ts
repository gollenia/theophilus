import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveMapLayer } from '../../resources/js/components/views/map/mapLayers.ts';

test('restores supported map layers and falls back for invalid or missing selections', () => {
    assert.equal(resolveMapLayer('terrain'), 'terrain');
    assert.equal(resolveMapLayer('simple'), 'simple');
    assert.equal(resolveMapLayer('standard'), 'standard');
    assert.equal(resolveMapLayer('obsolete'), 'standard');
    assert.equal(resolveMapLayer(null), 'standard');
});
