import { TogglePlugin } from '@platejs/toggle/react';
import { KEYS, type TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import type { BlockShortcutAction } from './blockShortcuts';
import { insertBlockWithMenu } from './insert-block-with-menu.ts';
import { adjacentBlockGroup, blockGroupEnd, moveBlockGroup, toggleContentIndent } from './toggle-structure.ts';

export function performBlockAction(editor: PlateEditor, index: number, action: BlockShortcutAction): boolean {
    const element = editor.children[index] as TElement | undefined;
    if (!element) return false;
    const path = [index];
    if (action === 'duplicate') {
        const end = blockGroupEnd(editor.children, index);
        const copies = structuredClone(editor.children.slice(index, end));
        function clearIds(node: TElement) {
            delete node.id;
            for (const child of node.children)
                if ('children' in child && Array.isArray(child.children)) clearIds(child as TElement);
        }
        for (const node of copies) clearIds(node as TElement);
        editor.tf.insertNodes(copies, { at: [end], select: true });
    } else if (action === 'delete') {
        const end = blockGroupEnd(editor.children, index);
        editor.tf.withoutNormalizing(() => {
            if (element.type === KEYS.toggle) {
                for (let child = index + 1; child < end; child++) {
                    const indent = Number(editor.children[child].indent ?? 0) - 1;
                    if (indent > 0) editor.tf.setNodes({ indent }, { at: [child] });
                    else editor.tf.unsetNodes('indent', { at: [child] });
                }
            }
            editor.tf.removeNodes({ at: path });
        });
    } else if (action === 'move-up' || action === 'move-down') {
        const direction = action === 'move-up' ? -1 : 1;
        const neighbor = index + direction;
        const groupMove =
            element.type === KEYS.toggle ||
            toggleContentIndent(editor.children, index) !== undefined ||
            (neighbor >= 0 &&
                neighbor < editor.children.length &&
                (editor.children[neighbor].type === KEYS.toggle ||
                    toggleContentIndent(editor.children, neighbor) !== undefined));
        if (groupMove) {
            if (
                adjacentBlockGroup(editor.children, index, direction) === null ||
                !moveBlockGroup(editor, index, direction)
            )
                return false;
        } else {
            if (neighbor < 0 || neighbor >= editor.children.length) return false;
            editor.tf.moveNodes({ at: path, to: [neighbor] });
        }
    } else {
        const insideToggle = toggleContentIndent(editor.children, index) !== undefined;
        const below = action === 'insert-below';
        const indent =
            element.type === KEYS.toggle && below
                ? Number(element.indent ?? 0) + 1
                : insideToggle
                  ? Number(element.indent ?? 0) - (element.listStyleType ? 1 : 0)
                  : 0;
        if (below && element.type === KEYS.toggle && typeof element.id === 'string') {
            editor.getApi(TogglePlugin).toggle.toggleIds([element.id], true);
        }
        insertBlockWithMenu(editor, [index + (below ? 1 : 0)], indent);
    }
    editor.tf.focus();
    return true;
}
