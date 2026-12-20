import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blockReferenceDesign } from '../../../resources/js/components/editor/block-reference-design.ts';

test('retains the selected block reference design and defaults to seamless', () => {
    assert.equal(blockReferenceDesign('link'), 'link');
    assert.equal(blockReferenceDesign('seamless'), 'seamless');
    assert.equal(blockReferenceDesign('accordion'), 'accordion');
    assert.equal(blockReferenceDesign(undefined), 'seamless');
    assert.equal(blockReferenceDesign('unknown'), 'seamless');
});
