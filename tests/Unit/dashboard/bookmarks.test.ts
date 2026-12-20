import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bookmarkFavicon, bookmarkLabel, bookmarkUrl } from '../../../resources/js/components/dashboard/widgets/bookmarks/bookmarks.ts';

test('normalizes web addresses and keeps the original host and path', () => {
    assert.equal(bookmarkUrl('beispiel.de/pfad'), 'https://beispiel.de/pfad');
    assert.equal(bookmarkUrl(' http://localhost:3000/test '), 'http://localhost:3000/test');
    assert.equal(bookmarkUrl('example.com:8080/a'), 'https://example.com:8080/a');
});

test('rejects unsafe and malformed links', () => {
    for (const url of [
        '',
        'javascript:alert(1)',
        'data:text/html,test',
        'file:///etc/passwd',
        'ftp://example.com',
        'https://name:password@example.com',
        'https://',
    ])
        assert.equal(bookmarkUrl(url), null);
});

test('uses a custom label or hostname and loads a favicon from the website origin', () => {
    assert.equal(bookmarkLabel('https://example.com/path', '  Dokumentation  '), 'Dokumentation');
    assert.equal(bookmarkLabel('https://example.com/path', null), 'example.com');
    assert.equal(bookmarkFavicon('https://example.com/path?token=private'), 'https://example.com/favicon.ico');
});
