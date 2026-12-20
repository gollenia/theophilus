import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatHistoricalDate, historicalYearDate, parseHistoricalDate } from '../../../resources/js/components/views/table/historicalDate.ts';

test('historical year conversion has no year zero and retains approximate labels', () => {
    const old = JSON.stringify({ year: 500, era: 'bce', approximate: true });
    assert.equal(formatHistoricalDate(old), 'ca. 500 v. Chr.');
    assert.equal(historicalYearDate(parseHistoricalDate(old)!).getFullYear(), -499);
    assert.equal(historicalYearDate({ year: 1, era: 'bce', approximate: false }).getFullYear(), 0);
    assert.equal(historicalYearDate({ year: 1, era: 'ce', approximate: false }).getFullYear(), 1);
    assert.equal(parseHistoricalDate('{"year":0,"era":"bce","approximate":false}'), null);
});
