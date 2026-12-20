import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clipGanttTasks, ganttRange, ganttWidth } from '../../../resources/js/components/views/gantt/ganttRange.ts';

const tasks = [{ id: '1', name: 'Task', start: new Date('2026-01-01T00:00:00'), end: new Date('2026-04-01T00:00:00') }];
const today = new Date('2026-02-01T00:00:00');

test('manual bounds clip tasks while automatic bounds include tasks and today', () => {
    const automatic = ganttRange(tasks, {}, today);
    assert.ok(automatic[0] < tasks[0].start && automatic[1] > tasks[0].end);
    const range = ganttRange(tasks, { range_start: '2026-02-01', range_end: '2026-03-01' }, today);
    const clipped = clipGanttTasks(tasks, range);
    assert.equal((clipped[0].start as Date).getTime(), range[0].getTime());
    assert.equal((clipped[0].end as Date).getTime(), range[1].getTime());
    assert.equal(clipGanttTasks(tasks, ganttRange(tasks, { range_start: '2027-01-01', range_end: '2027-02-01' }, today)).length, 0);
});

test('one automatic bound remains ordered and a shorter visible period expands the chart', () => {
    const range = ganttRange(tasks, { range_start: '2028-01-01' }, today);
    assert.ok(range[1] > range[0]);
    const year = ganttRange(tasks, { range_start: '2026-01-01', range_end: '2026-12-31' }, today);
    assert.ok(ganttWidth(900, year, 3) > ganttWidth(900, year, 12));
    assert.equal(ganttWidth(900, year, null), 900);
});

test('historical timelines do not expand automatically to today', () => {
    const historic = [{ id: 'h', name: 'Historic', start: new Date('0500-01-01T00:00:00'), end: new Date('0600-01-01T00:00:00') }];
    const range = ganttRange(historic, {}, today, false);
    assert.ok(range[1].getFullYear() < 700);
});
