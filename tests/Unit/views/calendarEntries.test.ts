import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCalendarEntries } from '../../../resources/js/components/views/calendar/calendarEntries.ts';
import type { CollectionEntry } from '../../../resources/js/components/views/table/types.ts';

function entry(id: number, date: string | null, propertyId = 1): CollectionEntry {
    return {
        id,
        title: id === 2 ? '' : `Eintrag ${id}`,
        outgoing_relations: [],
        property_values: [
            {
                property_id: propertyId,
                value_date: date,
                value_text: null,
                value_number: null,
                value_boolean: null,
                options: [],
            },
        ],
    };
}

const dateParts = (date: Date) => [date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours()];

test('uses the selected date property and preserves calendar dates without timezone shifts', () => {
    const result = getCalendarEntries(
        [entry(1, '2026-12-01T00:00:00.000000Z'), entry(2, '2026-12-02'), entry(3, '2026-12-03', 2)],
        1,
    );
    assert.deepEqual(
        result.events.map((event) => [
            event.id,
            event.title,
            dateParts(event.start),
            dateParts(event.end),
            event.allDay,
        ]),
        [
            ['1', 'Eintrag 1', [2026, 12, 1, 0], [2026, 12, 2, 0], true],
            ['2', 'Unbenannt', [2026, 12, 2, 0], [2026, 12, 3, 0], true],
        ],
    );
    assert.deepEqual(
        result.missing.map((item) => item.id),
        [3],
    );
});

test('keeps missing and invalid dates accessible outside the calendar', () => {
    const result = getCalendarEntries([entry(1, null), entry(2, 'invalid'), entry(3, '2026-02-31')], 1);
    assert.equal(result.events.length, 0);
    assert.deepEqual(
        result.missing.map((item) => item.id),
        [1, 2, 3],
    );
});

test('all-day events use the next local midnight across daylight saving changes', () => {
    const result = getCalendarEntries([entry(1, '2026-03-29'), entry(2, '2026-10-25')], 1);
    assert.deepEqual(
        result.events.map((event) => dateParts(event.end)),
        [
            [2026, 3, 30, 0],
            [2026, 10, 26, 0],
        ],
    );
});
