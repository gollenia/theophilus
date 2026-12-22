import assert from 'node:assert/strict';
import test from 'node:test';
import {
    dailyPassageLabel,
    dailyReference,
    localDate,
    localDay,
} from '../../../resources/js/components/dashboard/widgets/bible/dailyVerse.ts';

const schema = [
    { id: 'b', name: 'B', order: 2, verses: { '1': 2 } },
    { id: 'a', name: 'A', order: 1, verses: { '1': 3, '2': 1 } },
];

test('the daily verse stays fixed until local midnight and uses the selected translation', () => {
    const morning = localDay(new Date(2026, 2, 29, 0, 0));
    const evening = localDay(new Date(2026, 2, 29, 23, 59));
    const tomorrow = localDay(new Date(2026, 2, 30, 0, 0));
    assert.equal(morning, evening);
    assert.equal(tomorrow, morning + 1);
    const today = dailyReference(schema, 'sch_esword', morning);
    assert.deepEqual(dailyReference([...schema].reverse(), 'sch_esword', evening), today);
    assert.notEqual(dailyReference(schema, 'sch_esword', tomorrow).label, today.label);
    assert.equal(today.translation, 'sch_esword');
    assert.equal(today.start, today.end);
});

test('the daily rotation covers exactly the chapters and verses available', () => {
    const labels = Array.from({ length: 6 }, (_, i) => dailyReference(schema, 'test', i).label).sort();
    assert.deepEqual(labels, ['A 1,1', 'A 1,2', 'A 1,3', 'A 2,1', 'B 1,1', 'B 1,2']);
    assert.throws(() => dailyReference([], 'test', 1), { code: 'noVerses' });
});

test('daily passages use the local date and each translation’s own verse numbering', () => {
    assert.equal(localDate(new Date(2026, 11, 25, 23, 59)), '2026-12-25');
    const verse = (chapter: number, number: number) => ({ chapter, verse: number, text: '' });
    assert.equal(dailyPassageLabel({ translation: 'sch_esword', book: 'Jesaja', verses: [verse(9, 6)] }), 'Jesaja 9,6');
    assert.equal(dailyPassageLabel({ translation: 'wlc_esword', book: 'Jesaja', verses: [verse(9, 5)] }), 'Jesaja 9,5');
    assert.equal(
        dailyPassageLabel({ translation: 'x', book: 'Test', verses: [verse(1, 4), verse(2, 1)] }),
        'Test 1,4–2,1',
    );
});

test('daily Bible references use the interface language independently of the Bible translation', () => {
    assert.equal(
        dailyPassageLabel(
            { translation: 'sch_esword', book: 'Jesaja', verses: [{ chapter: 9, verse: 6, text: '' }] },
            'en',
        ),
        'Jesaja 9:6',
    );
});
