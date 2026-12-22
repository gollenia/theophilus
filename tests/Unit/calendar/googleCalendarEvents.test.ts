import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    calendarEventKey,
    googleCalendarColors,
    initialEventRange,
} from '../../../resources/js/components/calendar/googleCalendarEvents.ts';
import { toReuiCalendarEvent } from '../../../resources/js/components/calendar/googleCalendarReuiEvents.ts';

test('all-day events use the exclusive end date expected by the calendar', () => {
    const event = toReuiCalendarEvent(
        { id: 'one', start: { date: '2026-07-14' }, end: { date: '2026-07-16' } },
        'one',
        null,
    );
    assert.deepEqual([event?.start.getMonth(), event?.start.getDate()], [6, 14]);
    assert.deepEqual([event?.end.getMonth(), event?.end.getDate()], [6, 16]);
});

test('timed events retain the instant when shown in the local time zone', () => {
    const event = toReuiCalendarEvent(
        { id: 'two', start: { dateTime: '2026-07-14T09:00:00Z' }, end: { dateTime: '2026-07-14T10:00:00Z' } },
        'two',
        null,
    );
    assert.equal(event?.start.toISOString(), '2026-07-14T09:00:00.000Z');
    assert.equal(event?.end.toISOString(), '2026-07-14T10:00:00.000Z');
});

test('invalid or incomplete events are skipped', () => {
    assert.equal(
        toReuiCalendarEvent({ id: 'bad', start: { date: 'invalid' }, end: { date: '2026-01-02' } }, 'bad', null),
        null,
    );
    assert.equal(toReuiCalendarEvent({ id: 'incomplete' }, 'incomplete', null), null);
});

test('upcoming events merge calendars chronologically and show at most five', async () => {
    const { nextEvents, eventDate } = await import('../../../resources/js/components/calendar/upcomingEvents.ts');
    const calendar = { id: 'one', name: 'Privat', primary: true, writable: true, color: null };
    const another = { ...calendar, id: 'two' };
    const event = (id: string, date: string) => ({ id, start: { date }, end: { date } });
    const list = [
        { event: event('six', '2026-07-20'), calendar },
        { event: event('three', '2026-07-17'), calendar: another },
        { event: event('one', '2026-07-15'), calendar },
        { event: event('two', '2026-07-16'), calendar },
        { event: event('five', '2026-07-19'), calendar },
        { event: event('four', '2026-07-18'), calendar },
        { event: event('bad', '2026-02-31'), calendar },
    ];
    assert.deepEqual(
        nextEvents(list).map((item) => item.event.id),
        ['one', 'two', 'three', 'four', 'five'],
    );
    assert.equal(eventDate(list[2].event), '2026-07-15');
});

test('event identities distinguish calendars even if event IDs contain separators', () => {
    assert.notEqual(calendarEventKey('one', 'same'), calendarEventKey('two', 'same'));
    assert.notEqual(calendarEventKey('one:two', 'three'), calendarEventKey('one', 'two:three'));
    assert.equal(calendarEventKey('one', 'same'), calendarEventKey('one', 'same'));
});

test('calendar colors use readable text for light and dark backgrounds', () => {
    assert.deepEqual(googleCalendarColors('#ffffff'), {
        main: '#ffffff',
        container: '#ffffff',
        onContainer: '#000000',
    });
    assert.deepEqual(googleCalendarColors('#000080'), {
        main: '#000080',
        container: '#000080',
        onContainer: '#ffffff',
    });
    assert.equal(googleCalendarColors(null), null);
    assert.equal(googleCalendarColors('red; invalid'), null);
});

test('new event defaults preserve the clicked local time and handle midnight', () => {
    assert.deepEqual(initialEventRange('2026-07-14T09:00'), { start: '2026-07-14T09:00', end: '2026-07-14T10:00' });
    assert.deepEqual(initialEventRange('2026-07-14T23:30'), { start: '2026-07-14T23:30', end: '2026-07-15T00:30' });
    assert.deepEqual(initialEventRange(undefined), { start: '', end: '' });
    assert.deepEqual(initialEventRange('invalid'), { start: '', end: '' });
});

test('sidebar event dates stay compact across today, the next week and later dates', async () => {
    const { formatEventStart } = await import('../../../resources/js/components/calendar/upcomingEvents.ts');
    const now = new Date(2026, 6, 14, 8, 0);
    const timed = (year: number, month: number, day: number) => ({
        id: 'event',
        start: { dateTime: new Date(year, month - 1, day, 9, 30).toISOString() },
    });
    const allDay = (date: string) => ({ id: 'event', start: { date } });
    assert.equal(formatEventStart(timed(2026, 7, 14), now), '9:30');
    assert.equal(formatEventStart(allDay('2026-07-14'), now), '');
    assert.equal(formatEventStart(timed(2026, 7, 15), now), 'Mi 9:30');
    assert.equal(formatEventStart(allDay('2026-07-15'), now), 'Mi');
    assert.equal(formatEventStart(timed(2026, 7, 21), now), 'Di 9:30');
    assert.equal(formatEventStart(timed(2026, 7, 22), now), '22.07.');
    assert.equal(formatEventStart(allDay('2027-01-02'), now), '02.01.');
    assert.equal(formatEventStart(timed(2026, 7, 15), now, 'en-US'), 'Wed 9:30 AM');
    assert.equal(formatEventStart(allDay('2026-07-15'), now, 'en-GB'), 'Wed');
    assert.equal(formatEventStart(allDay('2027-01-02'), now, 'en-US'), '01/02');
    assert.equal(formatEventStart(allDay('2027-01-02'), now, 'en-GB'), '02/01');
});
