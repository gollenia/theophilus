import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatFormulaValue, formatNumber } from '../../../resources/js/components/views/table/propertyFormatting.ts';

test('adds units to formatted numbers without changing empty values', () => {
    const formatted = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(12.5);
    assert.equal(formatNumber(12.5, 2, 'kg'), `${formatted} kg`);
    assert.equal(formatNumber(12.5, 2), formatted);
    assert.equal(formatNumber(null, 2, 'kg'), '');
    assert.equal(formatNumber('invalid', 2, 'kg'), '');
});

test('adds units only to numeric formula results', () => {
    assert.equal(formatFormulaValue(0, 'km'), '0 km');
    assert.equal(formatFormulaValue(12.5, 'kg'), '12.5 kg');
    assert.equal(formatFormulaValue('Text', 'kg'), 'Text');
    assert.equal(formatFormulaValue(true, 'kg'), 'Ja');
    assert.equal(formatFormulaValue(null, 'kg'), '');
});
