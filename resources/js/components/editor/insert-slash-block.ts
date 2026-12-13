import { KEYS } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import { insertInsideToggle } from './toggle-structure.ts';

/** Replace the empty paragraph containing the slash command when insertion creates a separate block. */
export function insertSlashBlock(editor: PlateEditor, insert: () => void): void {
    const entry = editor.api.block();
    const source = entry?.[0];
    const sourcePath = entry?.[1];
    const canReplace = source && sourcePath?.length === 1 && source.type === KEYS.p && editor.api.isEmpty(source);
    const pathRef = canReplace ? editor.api.pathRef(sourcePath) : null;
    const blockCount = editor.children.length;

    try {
        insertInsideToggle(editor, insert);
        const path = pathRef?.current;
        if (!path || editor.children.length <= blockCount) return;
        const current = path.length === 1 ? editor.children[path[0]] : undefined;
        if (current && current.type === KEYS.p && current.id === source?.id && editor.api.isEmpty(current)) {
            editor.tf.removeNodes({ at: path });
        }
    } finally {
        pathRef?.unref();
    }
}
