import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDocumentStatistics } from '../../../resources/js/components/editor/document-statistics.ts';

test('counts words across formatted text and nested blocks without joining adjacent blocks', () => {
    assert.deepEqual(
        getDocumentStatistics([
            {
                type: 'p',
                children: [
                    { text: 'Über' },
                    { text: 'schrift', bold: true },
                    { text: ' und ' },
                    { type: 'a', children: [{ text: 'Link' }] },
                ],
            },
            {
                type: 'column',
                children: [
                    { type: 'p', children: [{ text: 'Ein' }] },
                    { type: 'p', children: [{ text: 'Beispiel-Text.' }] },
                ],
            },
        ]),
        { wordCount: 5, readingMinutes: 1 },
    );
});

test('calculates empty and longer reading times', () => {
    assert.deepEqual(getDocumentStatistics([]), { wordCount: 0, readingMinutes: 0 });
    assert.deepEqual(getDocumentStatistics([{ type: 'p', children: [{ text: Array(201).fill('Wort').join(' ') }] }]), {
        wordCount: 201,
        readingMinutes: 2,
    });
});
