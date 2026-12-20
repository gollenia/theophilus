import assert from 'node:assert/strict';
import { test } from 'node:test';
import { imageLinkUrl } from '../../../resources/js/components/editor/image-link.ts';

test('allows safe image links and rejects unsafe protocols and control characters', () => {
    assert.equal(imageLinkUrl('/images/example'), '/images/example');
    assert.equal(imageLinkUrl('https://example.com/image'), 'https://example.com/image');
    assert.equal(imageLinkUrl('javascript:alert(1)'), null);
    assert.equal(imageLinkUrl('//example.com/image'), null);
    for (const code of [0, 9, 10, 31, 127]) {
        assert.equal(imageLinkUrl(`/image${String.fromCharCode(code)}name`), null);
    }
});
