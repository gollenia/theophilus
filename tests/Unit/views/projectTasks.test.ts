import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    blocksCompletion,
    completionLocked,
    previewSubtask,
    projectOrder,
    projectSchedule,
} from '../../../resources/js/components/tasks/projectTasks.ts';
import type { Subtask, Task } from '../../../resources/js/components/tasks/tasks.ts';

const items: Subtask[] = [1, 2, 3, 4].map((id) => ({
    id,
    title: String(id),
    completed: false,
    progress: 0,
    status: 'pending',
}));
test('column moves preserve the relative list positions of unrelated cards', () => {
    assert.deepEqual(projectOrder(items, items[3], [items[0], items[2]], 1), [1, 2, 4, 3]);
    assert.deepEqual(projectOrder(items, items[0], items, 3), [2, 3, 4, 1]);
});
test('optimistic updates move cards without losing partial progress', () => {
    const active = previewSubtask(items, { action: 'update', id: 1, fields: { progress: 42 } });
    assert.equal(active[0].status, 'in_progress');
    const changed = previewSubtask(active, { action: 'update', id: 1, fields: { order_ids: [2, 1, 3, 4] } });
    assert.equal(changed[1].progress, 42);
    assert.equal(
        previewSubtask(changed, { action: 'update', id: 1, fields: { status: 'completed' } })[1].progress,
        100,
    );
});
test('schedule shows inclusive days, progress and dependencies on scheduled work only', () => {
    const day = { start_date: '2027-01-10', due_date: '2027-01-10' };
    const { tasks, missing } = projectSchedule([
        { ...items[0], ...day },
        { ...items[1], ...day, color: 'teal', progress: 35, dependency_ids: [1, 3] },
        items[2],
    ]);
    assert.equal(missing.length, 1);
    assert.deepEqual(tasks[1].dependsOn, ['1']);
    assert.equal(tasks[0].color, undefined);
    assert.equal(tasks[1].color, 'var(--color-teal-500)');
    assert.equal(tasks[1].progress, 0.35);
    assert.ok(tasks[0].end);
    assert.equal(new Date(tasks[0].end).getHours(), 23);
});

test('completion locks follow all predecessors and still allow reopening existing work', () => {
    const subtasks = [items[0], items[1], { ...items[2], dependency_ids: [1, 2], is_blocked: true }];
    const task = { status: 'pending', subtasks } as Task;
    assert.equal(blocksCompletion(task, { status: 'completed' }), true);
    for (const fields of [{ completed: true }, { status: 'completed' as const }, { progress: 100 }]) {
        assert.equal(blocksCompletion(task, { subtask: { action: 'update', id: 3, fields } }), true);
    }
    assert.equal(blocksCompletion(task, { subtask: { action: 'update', id: 3, fields: { progress: 99 } } }), false);
    const first = previewSubtask(subtasks, { action: 'update', id: 1, fields: { completed: true } });
    assert.ok(completionLocked(first[2]));
    const all = previewSubtask(first, { action: 'update', id: 2, fields: { completed: true } });
    assert.equal(completionLocked(all[2]), false);
    const reopened = previewSubtask(all, { action: 'update', id: 1, fields: { completed: false } });
    assert.ok(completionLocked(reopened[2]));
    assert.equal(completionLocked({ ...reopened[2], completed: true }), false);
});
