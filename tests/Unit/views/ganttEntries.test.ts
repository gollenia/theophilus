import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getGanttEntries } from '../../../resources/js/components/views/gantt/ganttEntries.ts';
import type { CollectionEntry } from '../../../resources/js/components/views/table/types.ts';

function entry(id: number, start: string | null, end: string | null): CollectionEntry {
    return {
        id,
        title: `Eintrag ${id}`,
        outgoing_relations: [],
        property_values: [
            { property_id: 1, value_date: start, value_text: null, value_number: null, value_boolean: null, options: [] },
            { property_id: 2, value_date: end, value_text: null, value_number: null, value_boolean: null, options: [] },
        ],
    };
}

test('builds tasks and milestones while keeping invalid or incomplete dates accessible', () => {
    const entries = [
        entry(1, '2026-03-01', '2026-03-05'),
        entry(2, '2026-03-05', '2026-03-05'),
        entry(3, null, '2026-03-05'),
        entry(4, '2026-03-06', '2026-03-05'),
        entry(5, '2026-02-30', '2026-03-05'),
    ];
    const result = getGanttEntries(entries, 1, 2);
    assert.deepEqual(result.tasks.map((task) => [task.id, task.milestone]), [['1', false], ['2', true]]);
    assert.deepEqual(result.missing.map((item) => item.id), [3, 4, 5]);
    assert.equal((result.tasks[0].start as Date).getDate(), 1);
});

test('historical properties form ranges and single-year milestones across eras', async () => {
    const { historicalYearDate, parseHistoricalDate, formatHistoricalDate } = await import('../../../resources/js/components/views/table/historicalDate.ts');
    const item = entry(1, null, null);
    item.property_values[0].value_text = JSON.stringify({ year: 500, era: 'bce', approximate: true });
    item.property_values[1].value_text = JSON.stringify({ year: 1, era: 'ce', approximate: false });
    const convert = (value: string | null) => { const date = parseHistoricalDate(value); return date ? historicalYearDate(date) : null; };
    const result = getGanttEntries([item], 1, 2, convert, formatHistoricalDate);
    assert.equal((result.tasks[0].start as Date).getFullYear(), -499);
    assert.equal((result.tasks[0].end as Date).getFullYear(), 1);
    assert.match(result.tasks[0].name, /ca\. 500 v\. Chr\./);
    assert.equal(getGanttEntries([item], 1, 1, convert, formatHistoricalDate).tasks[0].milestone, true);
});
