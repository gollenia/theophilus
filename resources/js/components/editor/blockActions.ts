import { TogglePlugin } from '@platejs/toggle/react';
import { KEYS, type TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import type { BlockShortcutAction } from './blockShortcuts';
import { insertBlockWithMenu } from './insert-block-with-menu.ts';
import { adjacentBlockGroup, blockGroupEnd, moveBlockGroup, toggleContentIndent } from './toggle-structure.ts';

export function columnBlocks(editor: PlateEditor, parent: number[]) {
    const node = editor.api.node<TElement>(parent)?.[0];
    return node?.type === KEYS.column ? (node.children as TElement[]) : undefined;
}

export function blockScope(editor: PlateEditor, path: number[]) {
    const parent = path.slice(0, -1);
    const blocks = parent.length ? columnBlocks(editor, parent) : editor.children;
    const index = path[path.length - 1];
    if (!blocks?.[index]) return;
    return { parent, blocks, index };
}

export function shortcutBlockPath(editor: PlateEditor, selection: number[]) {
    for (let depth = selection.length - 2; depth >= 2; depth--) {
        if (columnBlocks(editor, selection.slice(0, depth))) return selection.slice(0, depth + 1);
    }
    return [selection[0]];
}

export function removeBlocks(editor: PlateEditor, path: number[], count: number) {
    const scope = blockScope(editor, path);
    if (!scope) return;
    const { parent, index, blocks } = scope;
    editor.tf.withoutNormalizing(() => {
        if (parent.length && count === blocks.length)
            editor.tf.insertNodes(editor.api.create.block({ type: KEYS.p }), { at: [...parent, count] });
        for (let i = index + count - 1; i >= index; i--) editor.tf.removeNodes({ at: [...parent, i] });
    });
}

export function performBlockAction(
    editor: PlateEditor,
    target: number | number[],
    action: BlockShortcutAction,
): boolean {
    const path = typeof target === 'number' ? [target] : target;
    const scope = blockScope(editor, path);
    if (!scope) return false;
    const { parent, index, blocks } = scope;
    const element = blocks[index];
    if (action === 'duplicate') {
        const end = blockGroupEnd(blocks, index);
        const copies = structuredClone(blocks.slice(index, end));
        function clearIds(node: TElement) {
            delete node.id;
            for (const child of node.children)
                if ('children' in child && Array.isArray(child.children)) clearIds(child as TElement);
        }
        for (const node of copies) clearIds(node as TElement);
        editor.tf.insertNodes(copies, { at: [...parent, end], select: true });
    } else if (action === 'delete') {
        const end = blockGroupEnd(blocks, index);
        editor.tf.withoutNormalizing(() => {
            if (element.type === KEYS.toggle) {
                for (let child = index + 1; child < end; child++) {
                    const indent = Number(blocks[child].indent ?? 0) - 1;
                    if (indent > 0) editor.tf.setNodes({ indent }, { at: [...parent, child] });
                    else editor.tf.unsetNodes('indent', { at: [...parent, child] });
                }
            }
            removeBlocks(editor, path, 1);
        });
    } else if (action === 'move-up' || action === 'move-down') {
        const direction = action === 'move-up' ? -1 : 1;
        const neighbor = index + direction;
        const groupMove =
            element.type === KEYS.toggle ||
            toggleContentIndent(blocks, index) !== undefined ||
            (neighbor >= 0 &&
                neighbor < blocks.length &&
                (blocks[neighbor].type === KEYS.toggle || toggleContentIndent(blocks, neighbor) !== undefined));
        if (groupMove) {
            if (
                adjacentBlockGroup(blocks, index, direction) === null ||
                !moveBlockGroup(editor, index, direction, parent, blocks)
            )
                return false;
        } else {
            if (neighbor < 0 || neighbor >= blocks.length) return false;
            editor.tf.moveNodes({ at: path, to: [...parent, neighbor] });
        }
    } else {
        const insideToggle = toggleContentIndent(blocks, index) !== undefined;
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
        insertBlockWithMenu(editor, [...parent, index + (below ? 1 : 0)], indent);
    }
    editor.tf.focus();
    return true;
}
