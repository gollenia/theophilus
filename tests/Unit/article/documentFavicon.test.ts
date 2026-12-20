import assert from 'node:assert/strict';
import { test } from 'node:test';
import { documentFavicon } from '../../../resources/js/components/article/documentFavicon.ts';

const iconUrl = '/workspaces/one/articles/1/icon';

test('renders emoji safely as an SVG favicon', () => {
    const favicon = documentFavicon({ icon_type: 'emoji', icon: '📖' }, iconUrl);

    assert.match(decodeURIComponent(favicon), /<text[^>]*>📖<\/text>/);
    assert.doesNotMatch(decodeURIComponent(documentFavicon({ icon_type: 'emoji', icon: '<script>' }, iconUrl)), /<script>/);
});

test('renders the selected Lucide icon and falls back to the document icon', () => {
    const selected = decodeURIComponent(documentFavicon({ icon_type: 'lucide', icon: 'Heart' }, iconUrl));
    const fallback = decodeURIComponent(documentFavicon({ icon_type: 'lucide', icon: 'unknown' }, iconUrl));

    assert.match(selected, /lucide-heart/);
    assert.match(fallback, /lucide-file-text/);
    assert.match(decodeURIComponent(documentFavicon({}, iconUrl)), /lucide-file-text/);
});

test('uses the uploaded icon URL and changes it when the icon is updated', () => {
    const favicon = documentFavicon({ icon_type: 'upload', updated_at: '2026-12-11T12:00:00Z' }, iconUrl);

    assert.equal(favicon, `${iconUrl}?v=2026-12-11T12%3A00%3A00Z`);
    assert.notEqual(favicon, documentFavicon({ icon_type: 'upload', updated_at: 'later' }, iconUrl));
});

test('uses the collection icon as fallback for collections', () => {
    const favicon = decodeURIComponent(documentFavicon({}, iconUrl, 'collection'));
    const invalidIcon = decodeURIComponent(documentFavicon({ icon_type: 'lucide', icon: 'unknown' }, iconUrl, 'collection'));

    assert.match(favicon, /lucide-database/);
    assert.match(invalidIcon, /lucide-database/);
});
