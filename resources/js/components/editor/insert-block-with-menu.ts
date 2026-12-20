import { KEYS, type SlateEditor } from 'platejs';
import type { PlateEditor } from 'platejs/react';

export const mobileBlockMenus = new WeakMap<SlateEditor, () => void>();

export function insertBlockWithMenu(editor: PlateEditor, path: number[], indent: number): void {
    editor.tf.insertNodes(editor.api.create.block({ type: KEYS.p, ...(indent > 0 ? { indent } : {}) }), {
        at: path,
        select: true,
    });
    const open = mobileBlockMenus.get(editor);
    if (open) open();
    else editor.tf.insertText('/');
}
