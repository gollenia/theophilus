import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseArticleLink, parseBlockLink } from '../../../resources/js/components/editor/block-link.ts';

globalThis.window = { location: { origin: 'https://example.test' } } as Window & typeof globalThis;

test('recognizes public document and block links', () => {
    const id = 'f0qMITSOThaisZHc8gi2pw';
    assert.deepEqual(parseArticleLink(`/d/${id}`), { publicId: id });
    assert.deepEqual(parseBlockLink(`/d/${id}#b=abschnitt%201`), { publicId: id, block: 'abschnitt 1' });
    assert.equal(parseArticleLink(`https://other.test/d/${id}`), null);
    assert.equal(parseArticleLink(`/d/${id}#b=`), null);
    assert.equal(parseArticleLink(`/d/${id}#other`), null);
});
