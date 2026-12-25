import assert from 'node:assert/strict';
import test from 'node:test';
import { createInstance } from 'i18next';
import { toReuiCalendarEvent } from '../../../resources/js/components/calendar/googleCalendarReuiEvents.ts';
import {
    defaults,
    matches,
    parseTaskTab,
    taskResults,
    taskTabs,
} from '../../../resources/js/components/tasks/taskFilters.ts';
import type { Task } from '../../../resources/js/components/tasks/tasks.ts';
import { createFormatters } from '../../../resources/js/i18n/formatters.ts';
import de from '../../../resources/js/locales/de/planning.json' with { type: 'json' };
import en from '../../../resources/js/locales/en/planning.json' with { type: 'json' };

test('task tab IDs survive locale changes and existing bookmarks still select the same tasks', () => {
    for (const tab of taskTabs) assert.equal(parseTaskTab(tab), tab);
    assert.equal(parseTaskTab(null), 'all');
    assert.equal(parseTaskTab('unknown'), 'all');
    const tasks = [
        { status: 'pending', due_date: null },
        { status: 'in_progress', due_date: '2026-12-01' },
        { status: 'pending', due_date: '2026-12-22' },
        { status: 'pending', due_date: '2026-12-23' },
        { status: 'completed', due_date: '2026-12-22' },
    ] as Task[];
    for (const [legacy, tab, expected] of [
        ['Alle', 'all', [0, 1, 2, 3]],
        ['Heute', 'today', [1, 2]],
        ['Geplant', 'planned', [1, 2, 3]],
        ['Erledigt', 'completed', [4]],
    ] as const) {
        assert.equal(parseTaskTab(legacy), tab);
        const selected = tasks.flatMap((task, index) =>
            matches(task, { ...defaults, tab }, '2026-12-22') ? [index] : [],
        );
        assert.deepEqual(selected, expected);
    }
    assert.ok(matches(tasks[4], { ...defaults, view: 'kanban' }, '2026-12-22'));
});

test('archive and completed history remain separate from the seven-day board', () => {
    const task = { status: 'completed', completed_at: new Date(Date.now() - 8 * 86400000).toISOString() } as Task;
    assert.equal(parseTaskTab('archive'), 'archive');
    assert.equal(matches(task, { ...defaults, view: 'kanban' }, '2026-01-01'), false);
    assert.ok(matches(task, { ...defaults, tab: 'completed' }, '2026-01-01'));
    assert.ok(matches(task, { ...defaults, tab: 'archive' }, '2026-01-01'));
    assert.ok(
        matches({ ...task, completed_at: new Date().toISOString() }, { ...defaults, view: 'kanban' }, '2026-01-01'),
    );
});

test('task counts follow the list filters, search and due dates', () => {
    const tasks = [
        { title: 'Report', status: 'pending', due_date: '2026-12-01', workspace_id: 1 },
        { title: 'Report', status: 'pending', due_date: '2026-12-31', workspace_id: 1 },
        { title: 'Report', status: 'pending', due_date: null, workspace_id: 2 },
        { title: 'Other', status: 'pending', due_date: null, workspace_id: 1 },
        { title: 'Report', status: 'completed', due_date: null, workspace_id: 1 },
    ].map((t) => ({ ...t, tags: [], subtasks: [] })) as Task[];
    const result = taskResults(tasks, { ...defaults, tab: 'today', workspace: '1' }, '2026-12-20', 'report');
    assert.deepEqual(result.counts, { all: 2, today: 1, planned: 2, completed: 1 });
    assert.deepEqual(result.visible, [tasks[0]]);
});

test('calendar summaries, reminder times and counts respect language and regional format independently', async () => {
    const i18n = createInstance();
    await i18n.init({ resources: { de: { planning: de }, en: { planning: en } }, lng: 'en', defaultNS: 'planning' });
    const event = { id: '1', start: { date: '2026-12-21' }, end: { date: '2026-12-22' } };
    for (const [locale, fallback] of [
        ['de', 'Termin'],
        ['en', 'Event'],
    ] as const) {
        await i18n.changeLanguage(locale);
        assert.equal(toReuiCalendarEvent(event, '1', null, i18n.t('event'))?.title, fallback);
        assert.equal(
            toReuiCalendarEvent({ ...event, summary: 'Käse & Brot' }, '1', null, i18n.t('event'))?.title,
            'Käse & Brot',
        );
    }
    assert.equal(i18n.t('progressCount', { done: 1, count: 1 }), '1 of 1 subtask completed');
    assert.equal(i18n.t('progressCount', { done: 1, count: 3 }), '1 of 3 subtasks completed');
    const at = createFormatters('de-AT');
    assert.equal(at.clockTime('14:30:00'), '14:30');
    assert.match(i18n.t('defaultTime', { time: at.clockTime('09:00') }), /Reminders.*09:00/);
    const us = createFormatters('en-US');
    assert.match(us.clockTime('14:30'), /2:30 PM/);
    assert.equal(us.calendarDay('2026-12-21', false), 'Dec 21');
    assert.equal(us.numericDate(new Date(2026, 11, 21)), '12/21/2026');
});
