import assert from 'node:assert/strict';
import test from 'node:test';
import {
    formatDate,
    formatFormulaValue,
    formatNumber,
} from '../../../resources/js/components/views/table/propertyFormatting.ts';
import de from '../../../resources/js/locales/de/collections.json' with { type: 'json' };
import en from '../../../resources/js/locales/en/collections.json' with { type: 'json' };

test('collection values respect language and regional format independently', () => {
    assert.equal(formatFormulaValue(false, null, en, 'de-AT'), 'No');
    assert.equal(formatFormulaValue(true, null, de, 'en-US'), 'Ja');
    assert.equal(formatFormulaValue(12.5, 'kg', en, 'de-AT'), '12,5 kg');
    assert.equal(formatNumber(12.5, 2, 'kg', 'en-US'), '12.50 kg');
    assert.equal(formatDate('2026-12-03', 'en-US'), '12/03/2026');
    assert.equal(formatDate('2026-12-03', 'de-DE'), '03.12.2026');
});
