import assert from 'node:assert/strict';
import { test } from 'node:test';
import { localCalendarDate } from '../../../resources/js/components/calendar/calendarDate.ts';
import { toReuiCalendarEvent } from '../../../resources/js/components/calendar/googleCalendarReuiEvents.ts';

test('all-day events preserve their exclusive end date', () => {
    const event = toReuiCalendarEvent(
        { id: 'one', start: { date: '2026-07-14' }, end: { date: '2026-07-16' } },
        'calendar:one',
        '#123456',
    );
    assert.equal(event?.start.getDate(), 14);
    assert.equal(event?.end.getDate(), 16);
    assert.equal(event?.allDay, true);
    assert.equal(event?.color, '#123456');
    assert.equal(event?.id, 'calendar:one');
});

test('timed events retain their instants and reject malformed dates', () => {
    assert.equal(localCalendarDate('2026-02-31'), null);
    const event = toReuiCalendarEvent(
        { id: 'two', start: { dateTime: '2026-07-14T09:00:00Z' }, end: { dateTime: '2026-07-14T10:00:00Z' } },
        'two',
        'invalid',
    );
    assert.equal(event?.start.toISOString(), '2026-07-14T09:00:00.000Z');
    assert.equal(event?.end.toISOString(), '2026-07-14T10:00:00.000Z');
    assert.equal(event?.color, undefined);
    assert.equal(
        toReuiCalendarEvent({ id: 'bad', start: { date: '2026-02-31' }, end: { date: '2026-03-02' } }, 'bad', null),
        null,
    );
    assert.equal(
        toReuiCalendarEvent({ id: 'bad', start: { date: '2026-01-03' }, end: { date: '2026-01-02' } }, 'bad', null),
        null,
    );
});
