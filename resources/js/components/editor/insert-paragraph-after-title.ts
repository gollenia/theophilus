import { KEYS } from 'platejs';
import type { PlateEditor } from 'platejs/react';

export function insertParagraphAfterTitle(editor: PlateEditor): void {
    const first = editor.children[0];
    const isOnlyEmptyParagraph =
        editor.children.length === 1 &&
        first?.type === KEYS.p &&
        Object.keys(first).every((key) => ['id', 'type', 'children'].includes(key)) &&
        first.children.length === 1 &&
        'text' in first.children[0] &&
        first.children[0].text === '' &&
        Object.keys(first.children[0]).every((key) => key === 'text');

    if (isOnlyEmptyParagraph) {
        editor.tf.select({ path: [0, 0], offset: 0 });
        return;
    }
    editor.tf.insertNodes(editor.api.create.block({ type: KEYS.p }), { at: [0], select: true });
}
