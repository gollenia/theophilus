import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bibleTextStyle } from '../../../resources/js/components/editor/bible-text-style.ts';

test('uses the language, direction and font requested by the bible translation', () => {
    assert.deepEqual(bibleTextStyle({ translation: 'wlc_esword', name: 'WLC', lang: 'hb', font: 'hebrew', direction: 'rtl' }), {
        lang: 'hbo', dir: 'rtl', fontFamily: '"SBL Hebrew", "Noto Serif Hebrew", "Ezra SIL", serif',
    });
    assert.deepEqual(bibleTextStyle({ translation: 'sbl_esword', name: 'SBL', lang: 'gr', font: 'greek', direction: 'ltr' }), {
        lang: 'grc', dir: 'ltr', fontFamily: '"SBL Greek", "Noto Serif", serif',
    });
    assert.deepEqual(bibleTextStyle({ translation: 'sch_esword', name: 'Schlachter', lang: 'de', font: null, direction: 'ltr' }), {
        lang: 'de', dir: 'ltr', fontFamily: undefined,
    });
});
