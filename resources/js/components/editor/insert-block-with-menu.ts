import { KEYS } from 'platejs';
import type { PlateEditor } from 'platejs/react';

export function insertBlockWithMenu(editor: PlateEditor, path: number[], indent: number): void {
    editor.tf.insertNodes(editor.api.create.block({ type: KEYS.p, ...(indent > 0 ? { indent } : {}) }), {
        at: path,
        select: true,
    });
    editor.tf.insertText('/');
}
