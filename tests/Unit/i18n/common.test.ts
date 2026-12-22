import assert from 'node:assert/strict';
import test from 'node:test';
import { createInstance } from 'i18next';
import { cascaderLabels, filterLabels, gridLabels } from '../../../resources/js/components/reui/translations.ts';
import de from '../../../resources/js/locales/de/common.json' with { type: 'json' };
import en from '../../../resources/js/locales/en/common.json' with { type: 'json' };

test('shared labels follow the language and preserve names and counts', async () => {
    const instance = createInstance();
    await instance.init({
        lng: 'de',
        resources: { de: { common: de }, en: { common: en } },
        defaultNS: 'common',
        interpolation: { escapeValue: false },
    });
    const t = instance.getFixedT(null, 'common');
    assert.equal(gridLabels(t).loading, 'Wird geladen …');
    assert.equal(cascaderLabels(t).itemCount(1), '1 Eintrag');
    assert.equal(filterLabels(t).itemCount(2), '2 Einträge');
    assert.match(cascaderLabels(t).keyboardHint('tree', 'rtl'), /links zum Ausklappen/);

    await instance.changeLanguage('en');
    assert.equal(gridLabels(t).loading, 'Loading...');
    assert.equal(gridLabels(t).paginationInfo({ from: 1, to: 5, count: 10 }), '1–5 of 10');
    assert.equal(cascaderLabels(t).itemCount(0), '0 items');
    assert.equal(filterLabels(t).itemCount(1), '1 item');
    assert.equal(filterLabels(t).reorderAnnouncement('A & B', 2, 3), 'A & B moved to position 2 of 3');
});
