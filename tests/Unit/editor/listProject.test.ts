import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KEYS } from 'platejs';
import { createPlateEditor } from 'platejs/react';
import { projectList } from '../../../resources/js/components/editor/list-project.ts';

function row(text: string, listStyleType: string = KEYS.ul, checked = false) {
    return { type: KEYS.p, listStyleType, checked, indent: 1, children: [{ text }] };
}

test('clicking the middle checkbox converts only the contiguous checklist in a single undo step', () => {
    const editor = createPlateEditor({
        value: [
            row('Vorher'),
            row('Erledigt', KEYS.listTodo, true),
            { ...row('Zwei', KEYS.listTodo), indent: 2, children: [{ text: 'Zwei', bold: true }, { text: ' Teile' }] },
            row(' ', KEYS.listTodo),
            row('Danach', KEYS.ol),
        ],
    });
    const original = structuredClone(editor.children);
    const list = projectList(editor, editor.children[2]);
    assert.deepEqual(
        list?.subtasks.map(({ title, completed }) => [title, completed]),
        [
            ['Erledigt', true],
            ['Zwei Teile', false],
        ],
    );
    assert.ok(list?.insert(17, false));
    assert.equal(editor.children.length, 3);
    assert.equal(editor.children[1].type, 'project_block');
    assert.equal(editor.children[1].projectId, 17);
    assert.equal(editor.children[1].view, 'subtasks');
    assert.equal(editor.children[1].id, original[1].id);
    assert.equal(editor.api.string([2]), 'Danach');
    editor.tf.undo();
    assert.deepEqual(editor.children, original);
});

test('bullets can stay in the document and stale checkmarks do not complete them', () => {
    const editor = createPlateEditor({ value: [row('A', KEYS.ul, true), row('B'), row('C', KEYS.ol)] });
    assert.equal(projectList(editor, editor.children[2]), null);
    const list = projectList(editor, editor.children[0]);
    assert.deepEqual(
        list?.subtasks.map((item) => item.completed),
        [false, false],
    );
    assert.ok(list?.insert(22, true));
    assert.equal(editor.children[2].projectId, 22);
    assert.equal(editor.api.string([0]), 'A');
    assert.equal(editor.api.string([1]), 'B');
    assert.equal(editor.api.string([3]), 'C');
});

test('changed or invalid lists cannot be overwritten', () => {
    const editor = createPlateEditor({ value: [row('A'), row('B')] });
    const list = projectList(editor, editor.children[0]);
    editor.tf.setNodes({ checked: true }, { at: [1] });
    assert.equal(list?.insert(44, false), false);
    assert.equal(editor.children.length, 2);
    for (const value of [[row(' ')], [row('x'.repeat(256))], Array.from({ length: 101 }, () => row('A'))]) {
        const invalid = createPlateEditor({ value });
        const conversion = projectList(invalid, invalid.children[0]);
        assert.ok(conversion?.error);
        assert.equal(conversion.insert(1, false), false);
    }
});
