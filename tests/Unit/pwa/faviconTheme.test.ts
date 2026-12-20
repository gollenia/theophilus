import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

test('application favicon follows the system theme without replacing a document icon', () => {
    const icon = { href: '', dataset: { documentFavicon: '' } };
    const listeners = new Map<string, () => void>();
    const theme = {
        matches: false,
        addEventListener: (event: string, callback: () => void) => listeners.set(event, callback),
    };
    const document = {
        getElementById: () => icon,
        addEventListener: (event: string, callback: () => void) => listeners.set(event, callback),
    };
    const window = { matchMedia: () => theme };

    runInNewContext(readFileSync(new URL('../../../public/favicon-theme.js', import.meta.url), 'utf8'), { document, window });
    assert.equal(icon.href, '/favicon.svg?v=6');

    theme.matches = true;
    listeners.get('change')?.();
    assert.equal(icon.href, '/favicon-hell.svg?v=2');

    icon.dataset.documentFavicon = 'true';
    icon.href = 'document-icon';
    theme.matches = false;
    listeners.get('change')?.();
    assert.equal(icon.href, 'document-icon');

    icon.dataset.documentFavicon = '';
    listeners.get('theophilus:refresh-favicon')?.();
    assert.equal(icon.href, '/favicon.svg?v=6');
});
