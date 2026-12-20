import { TogglePlugin } from '@platejs/toggle/react';
import { KEYS } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import { toggleContentIndent } from '@/components/editor/toggle-structure';
import { setBlockType } from '@/components/editor/transforms';

export function applyBlock(editor: PlateEditor, type: string) {
    if (type === KEYS.blockquote) {
        setBlockType(editor, type);
        return;
    }
    const list = type === KEYS.ul || type === KEYS.ol || type === KEYS.listTodo;
    const entry = editor.api.block();
    const block = entry?.[0];
    const insideToggle = entry ? toggleContentIndent(editor.children, entry[1][0]) !== undefined : false;
    const currentIndent = Number(block?.indent ?? 0);
    editor.tf.setNodes(
        list
            ? {
                  type: KEYS.p,
                  indent: insideToggle ? Math.max(1, currentIndent + (block?.listStyleType ? 0 : 1)) : 1,
                  listStyleType: type,
              }
            : { type },
        { match: (node) => editor.api.isBlock(node) },
    );
    if (!list) {
        if (!insideToggle) {
            editor.tf.unsetNodes('indent', {
                match: (node) => editor.api.isBlock(node),
            });
        } else if (block?.listStyleType && currentIndent > 1) {
            editor.tf.setNodes({ indent: currentIndent - 1 }, { match: (node) => editor.api.isBlock(node) });
        } else if (block?.listStyleType) {
            editor.tf.unsetNodes('indent', {
                match: (node) => editor.api.isBlock(node),
            });
        }
        editor.tf.unsetNodes(['listStyleType'], {
            match: (node) => editor.api.isBlock(node),
        });
    }
    if (type === KEYS.toggle && typeof block?.id === 'string') {
        editor.getApi(TogglePlugin).toggle.toggleIds([block.id], true);
        const entry = editor.api.block();
        if (entry && entry[1].length === 1) {
            const index = entry[1][0];
            const next = editor.children[index + 1];
            const toggleIndent = Number(entry[0].indent ?? 0);
            if (!next || Number(next.indent ?? 0) <= toggleIndent) {
                editor.tf.insertNodes(
                    {
                        type: KEYS.p,
                        indent: toggleIndent + 1,
                        children: [{ text: '' }],
                    },
                    { at: [index + 1], select: false },
                );
            }
        }
    }
}
