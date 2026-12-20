import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getPrintReadiness } from '../../../resources/js/components/editor/print-readiness.ts';

function documentContents({ loading = false, error = false, images = [] }: {
    loading?: boolean; error?: boolean; images?: { complete: boolean; naturalWidth: number }[];
} = {}): HTMLElement {
    return {
        querySelector(selector: string) {
            if (selector === '[data-print-loading]') return loading ? {} : null;
            if (selector === '[role="alert"]') return error ? {} : null;
            if (selector === '[role="status"]') return {};
            return null;
        },
        querySelectorAll() { return images; },
    } as unknown as HTMLElement;
}

test('screen reader status regions do not block printing, but real loading states do', () => {
    assert.equal(getPrintReadiness(documentContents(), true), 'ready');
    assert.equal(getPrintReadiness(documentContents({ loading: true }), true), 'loading');
    assert.equal(getPrintReadiness(documentContents(), false), 'loading');
    assert.equal(getPrintReadiness(documentContents({ images: [{ complete: false, naturalWidth: 0 }] }), true), 'loading');
});

test('failed content or images stop the print preparation with an error', () => {
    assert.equal(getPrintReadiness(documentContents({ error: true }), true), 'error');
    assert.equal(getPrintReadiness(documentContents({ images: [{ complete: true, naturalWidth: 0 }] }), true), 'error');
    assert.equal(getPrintReadiness(documentContents({ images: [{ complete: true, naturalWidth: 200 }] }), true), 'ready');
});
