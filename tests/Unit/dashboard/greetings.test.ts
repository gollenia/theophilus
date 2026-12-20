import assert from 'node:assert/strict';
import test from 'node:test';
import { firstName, greetingFor, timeOfDay } from '../../../resources/js/components/dashboard/widgets/greeting_heading/greetings.ts';

test('the greeting follows local time and changes at the period boundaries', () => {
    const time = (hour: number, minute = 0) => new Date(2026, 11, 20, hour, minute);
    assert.equal(timeOfDay(time(4, 59)), 'night');
    assert.equal(timeOfDay(time(5)), 'morning');
    assert.equal(timeOfDay(time(11)), 'day');
    assert.equal(timeOfDay(time(17)), 'evening');
    assert.equal(timeOfDay(time(22)), 'night');
    assert.equal(greetingFor(time(8), 'widget'), greetingFor(time(10, 59), 'widget'));
});

test('optional names use the first word and are inserted before punctuation', () => {
    assert.equal(firstName('  Thomas   Beispiel '), 'Thomas');
    assert.equal(firstName('   '), '');
    const date = new Date(2026, 11, 20, 12);
    for (let index = 0; index < 30; index++) {
        const id = String(index);
        const plain = greetingFor(date, id);
        const named = greetingFor(date, id, 'Thomas Beispiel');
        assert.equal(named, plain.endsWith('?') ? `${plain.slice(0, -1)}, Thomas?` : `${plain}, Thomas`);
        assert.equal(greetingFor(date, id, ''), plain);
        assert.equal(greetingFor(date, id, 'Displayed Name', 'Anna Maria'), plain.endsWith('?') ? `${plain.slice(0, -1)}, Anna Maria?` : `${plain}, Anna Maria`);
    }
});
