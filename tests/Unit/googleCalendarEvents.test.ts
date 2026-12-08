import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toCalendarEvent } from '../../resources/js/components/calendar/googleCalendarEvents.ts';

test('all-day events use the inclusive end date expected by Schedule X', () => {
    const event = toCalendarEvent({ id: 'one', start: { date: '2026-07-14' }, end: { date: '2026-07-16' } });
    assert.equal(event?.start.toString(), '2026-07-14');
    assert.equal(event?.end.toString(), '2026-07-15');
});

test('timed events retain the instant when shown in the local time zone', () => {
    const event = toCalendarEvent(
        { id: 'two', start: { dateTime: '2026-07-14T09:00:00Z' }, end: { dateTime: '2026-07-14T10:00:00Z' } },
        'Europe/Vienna',
    );
    assert.equal(event?.start.toString(), '2026-07-14T11:00:00+02:00[Europe/Vienna]');
    assert.equal(event?.end.toString(), '2026-07-14T12:00:00+02:00[Europe/Vienna]');
});

test('invalid or incomplete events are skipped', () => {
    assert.equal(toCalendarEvent({ id: 'bad', start: { date: 'invalid' }, end: { date: '2026-01-02' } }), null);
    assert.equal(toCalendarEvent({ id: 'incomplete' }), null);
});
