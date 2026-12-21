import { KEYS, type TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import type { Subtask } from '@/components/tasks/tasks';

export function isProjectListItem(element: TElement) {
    return element.type === KEYS.p && (element.listStyleType === KEYS.ul || element.listStyleType === KEYS.listTodo);
}

export function projectList(editor: PlateEditor, element: TElement) {
    const blocks = editor.children;
    const index = blocks.findIndex(
        (node) => node === element || (typeof element.id === 'string' && element.id === node.id),
    );
    if (index < 0 || !isProjectListItem(blocks[index])) return null;
    const matches = (node: TElement) => isProjectListItem(node) && node.listStyleType === blocks[index].listStyleType;
    let start = index;
    let end = index + 1;
    while (start > 0 && matches(blocks[start - 1])) start--;
    while (end < blocks.length && matches(blocks[end])) end++;
    const rows = blocks.slice(start, end);
    const subtasks: Subtask[] = [];
    for (const [offset, row] of rows.entries()) {
        const title = editor.api.string([start + offset]).trim();
        if (!title) continue;
        const completed = row.listStyleType === KEYS.listTodo && row.checked === true;
        subtasks.push({
            id: String(offset),
            title,
            completed,
            status: completed ? 'completed' : 'pending',
            progress: completed ? 100 : 0,
        });
    }
    const error =
        subtasks.length === 0
            ? 'Die Liste enthält keine Einträge mit Text.'
            : subtasks.length > 100
              ? 'Ein Projekt kann höchstens 100 Unteraufgaben enthalten.'
              : subtasks.some((item) => Array.from(item.title).length > 255)
                ? 'Ein Listeneintrag ist länger als 255 Zeichen. Kürze ihn vor dem Umwandeln.'
                : null;
    const indent = Math.max(0, Math.min(...rows.map((row) => Number(row.indent ?? 1))) - 1);
    const unchanged = () => rows.every((row, i) => editor.children[start + i] === row) && !editor.dom.readOnly;
    function insert(projectId: number, keepList: boolean) {
        if (error || !unchanged()) return false;
        const at = keepList ? end : start;
        const block: TElement = {
            type: 'project_block',
            projectId,
            view: 'subtasks',
            children: [{ text: '' }],
            ...(indent ? { indent } : {}),
            ...(!keepList && rows[0].id ? { id: rows[0].id } : {}),
        };
        editor.tf.withNewBatch(() =>
            editor.tf.withoutNormalizing(() => {
                if (!keepList) {
                    for (let i = end - 1; i >= start; i--) editor.tf.removeNodes({ at: [i] });
                }
                editor.tf.insertNodes(block, { at: [at], select: false });
            }),
        );
        return true;
    }
    return { subtasks, error, unchanged, insert };
}
