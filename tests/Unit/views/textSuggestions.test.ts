import assert from 'node:assert/strict';
import test from 'node:test';
import { columnTexts, textSuggestions } from '../../../resources/js/components/views/table/textSuggestions.ts';
import type { CollectionEntry } from '../../../resources/js/components/views/table/types.ts';

function entry(id: number, text: string, propertyId = 1): CollectionEntry {
    return {
        id, title: '', outgoing_relations: [],
        property_values: [{ property_id: propertyId, value_text: text, value_number: null, value_boolean: null, value_date: null, options: [] }],
    };
}

test('text suggestions use other rows of the same column and preserve original spelling', () => {
    const values = columnTexts([
        entry(1, 'Innenstadt'), entry(2, 'Innsbruck'), entry(3, 'INNSBRUCK'), entry(4, 'Inzing'),
        entry(5, 'Innviertel', 2), entry(6, '  '), entry(7, 'In\nTirol'),
    ], 1, 1);
    assert.deepEqual(textSuggestions(values, 'in'), ['Innsbruck', 'Inzing']);
    assert.deepEqual(textSuggestions(values, 'INN'), ['Innsbruck']);
    assert.deepEqual(textSuggestions(values, 'bruck'), []);
    assert.deepEqual(textSuggestions(values, ''), []);
});

test('exact matches remain editable and the list is limited to five prefixes', () => {
    const values = columnTexts(['Ort', 'Ort A', 'Ort B', 'Ort C', 'Ort D', 'Ort E'].map((name,i)=>entry(i+1,name)),1,7);
    assert.deepEqual(textSuggestions(values,'ort'),[]);
    assert.equal(textSuggestions(values,'Or').length,5);
    assert.deepEqual(textSuggestions(values,'Ort E'),[]);
});
