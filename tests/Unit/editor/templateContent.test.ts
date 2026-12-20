import assert from 'node:assert/strict';
import { test } from 'node:test';
import { templateHasContent } from '../../../resources/js/components/editor/template-content.ts';

test('empty templates do not replace the current document', () => {
    assert.equal(templateHasContent([]), false);
    assert.equal(templateHasContent([{ type: 'p', children: [{ text: ' ' }] }]), false);
    assert.equal(templateHasContent([{ type: 'h1', children: [{ text: '' }] }]), false);
});

test('templates with text or non-text blocks can be applied', () => {
    assert.equal(templateHasContent([{ type: 'p', children: [{ text: 'Text' }] }]), true);
    assert.equal(templateHasContent([{ type: 'img', children: [{ text: '' }] }]), true);
    assert.equal(templateHasContent([{ type: 'hr', children: [{ text: '' }] }]), true);
});
