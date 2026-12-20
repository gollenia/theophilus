import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    countdownParts,
    formatCountdownDate,
    nextCountdownEntry,
} from '../../../resources/js/components/dashboard/widgets/countdown/countdown.ts';
import type { CollectionEntry } from '../../../resources/js/components/views/table/types.ts';

function entry(id: number, date: string | null, propertyId = 7): CollectionEntry {
    return {
        id,
        title: `Termin ${id}`,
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

test('automatically selects the nearest valid collection date, including today', () => {
    const entries = [
        entry(1, '2026-12-20'),
        entry(2, '2026-12-16'),
        entry(3, '2026-12-17'),
        entry(4, null),
        entry(5, '2026-13-40'),
        entry(6, '2026-12-18', 8),
    ];
    assert.equal(nextCountdownEntry(entries, 7, new Date(2026, 11, 17, 15).getTime())?.id, 3);
    assert.equal(nextCountdownEntry(entries, 7, new Date(2026, 11, 18).getTime())?.id, 1);
    assert.equal(nextCountdownEntry(entries, 7, new Date(2026, 11, 21).getTime()), undefined);
});

test('calculates remaining days, hours, minutes and seconds', () => {
    assert.deepEqual(countdownParts(90061000, 0), { days: 1, hours: 1, minutes: 1, seconds: 1 });
    assert.deepEqual(countdownParts(1, 0), { days: 0, hours: 0, minutes: 0, seconds: 1 });
});

test('marks reached and invalid targets without negative values', () => {
    assert.equal(countdownParts(1000, 1000), null);
    assert.equal(countdownParts(1000, 1001), null);
    assert.equal(countdownParts(Number.NaN, 0), null);
});

test('formats dates and times, keeping an all-day calendar date independent of the viewer timezone', () => {
    const local = new Date(2026, 11, 16, 14, 30);
    assert.equal(formatCountdownDate(local, true), '16.12.2026');
    assert.equal(formatCountdownDate(local, false), '16.12.2026, 14:30');
    assert.equal(formatCountdownDate(new Date('2026-07-14T22:00:00Z'), true, '2026-07-15'), '15.07.2026');
});
