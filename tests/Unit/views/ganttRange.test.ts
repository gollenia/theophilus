import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clipGanttTasks, ganttRange, ganttWidth } from '../../../resources/js/components/views/gantt/ganttRange.ts';
import {
    scheduleDates,
    scheduleEvent,
    scheduleScale,
    scheduleWindow,
    weekLabel,
} from '../../../resources/js/components/views/gantt/ganttSchedule.ts';

const tasks = [{ id: '1', name: 'Task', start: new Date('2026-01-01T00:00:00'), end: new Date('2026-04-01T00:00:00') }];
const today = new Date('2026-02-01T00:00:00');

test('manual bounds clip tasks while automatic bounds include tasks and today', () => {
    const automatic = ganttRange(tasks, {}, today);
    assert.ok(automatic[0] < tasks[0].start && automatic[1] > tasks[0].end);
    const range = ganttRange(tasks, { range_start: '2026-02-01', range_end: '2026-03-01' }, today);
    const clipped = clipGanttTasks(tasks, range);
    assert.equal((clipped[0].start as Date).getTime(), range[0].getTime());
    assert.equal((clipped[0].end as Date).getTime(), range[1].getTime());
    assert.equal(
        clipGanttTasks(tasks, ganttRange(tasks, { range_start: '2027-01-01', range_end: '2027-02-01' }, today)).length,
        0,
    );
});

test('one automatic bound remains ordered and a shorter visible period expands the chart', () => {
    const range = ganttRange(tasks, { range_start: '2028-01-01' }, today);
    assert.ok(range[1] > range[0]);
    const year = ganttRange(tasks, { range_start: '2026-01-01', range_end: '2026-12-31' }, today);
    assert.ok(ganttWidth(900, year, 3) > ganttWidth(900, year, 12));
    assert.equal(ganttWidth(900, year, null), 900);
});

test('historical timelines do not expand automatically to today', () => {
    const historic = [
        { id: 'h', name: 'Historic', start: new Date('0500-01-01T00:00:00'), end: new Date('0600-01-01T00:00:00') },
    ];
    const range = ganttRange(historic, {}, today, false);
    assert.ok(range[1].getFullYear() < 700);
});

test('ReUI uses exclusive midnights while project updates keep inclusive calendar days across DST', () => {
    for (const date of ['2027-03-28', '2027-10-31', '2028-02-29']) {
        const event = scheduleEvent(
            {
                id: '1',
                name: 'Entwurf',
                start: new Date(`${date}T00:00:00`),
                end: new Date(`${date}T23:59:59.999`),
                progress: 0.35,
                dependsOn: ['2'],
            },
            true,
        );
        assert.equal(event.readOnly, false);
        assert.equal(event.progress, 35);
        assert.deepEqual(event.dependencies, ['2']);
        assert.equal(event.end.getHours(), 0);
        assert.deepEqual(scheduleDates(event.start, event.end), { start_date: date, due_date: date });
        assert.equal(scheduleDates(event.end, event.start), null);
    }
});

test('read-only collection milestones and project blocks cannot be rescheduled', () => {
    const [task] = tasks;
    const event = scheduleEvent({ ...task, end: task.start, milestone: true }, false);
    assert.equal(event.readOnly, true);
    assert.equal(event.start.getTime(), event.end.getTime());
    assert.equal(scheduleEvent(task, false).readOnly, true);
    const range = scheduleWindow([task.start, task.end], 6);
    assert.equal(range.end.getMonth(), 6);
    assert.equal(scheduleScale(range, 850), 'year');
});

test('week columns label the inclusive dates covered by each visible interval', () => {
    const label = (start: string, end: string) =>
        weekLabel({ start: new Date(`${start}T00:00:00`), end: new Date(`${end}T00:00:00`) });
    assert.equal(label('2027-01-08', '2027-01-15'), '8.–14. Jan.');
    assert.equal(label('2027-01-29', '2027-02-05'), '29. Jan.–4. Feb.');
    assert.equal(label('2026-12-25', '2027-01-01'), '25.–31. Dez.');
    assert.equal(label('2026-12-30', '2027-01-06'), '30. Dez.–5. Jan.');
    assert.equal(label('2027-03-26', '2027-03-30'), '26.–29. März');
    assert.equal(label('2027-01-15', '2027-01-16'), '15. Jan.');
});
