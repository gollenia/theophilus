import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pdfExportValue } from '../../../resources/js/components/editor/pdf-export-value.ts';

test('PDF export keeps text and block markers while omitting audio and video', () => {
    const text = { type: 'p', blockMarker: { type: 'emoji', icon: '📌' }, children: [{ text: 'Inhalt' }] };
    const audio = { type: 'audio', children: [{ text: '' }] };
    const video = { type: 'media_embed', children: [{ text: '' }] };
    assert.deepEqual(pdfExportValue([text, audio, video]), [text]);
    assert.deepEqual(pdfExportValue([audio, video]), []);
});
