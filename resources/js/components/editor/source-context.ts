import type { TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import { createContext } from 'react';
import { getSourceEditor } from './source-registry.ts';

export const SourceContext = createContext<(editor: PlateEditor, element: TElement) => void>(() => {});

export function isSourceBlock(type: unknown) {
    return !!getSourceEditor(type);
}

// A slash command can remove its empty paragraph and shift the inserted node's path.
export function insertedSourceBlock(editor: PlateEditor) {
    const inserted = editor.operations.findLast((op) => op.type === 'insert_node' && isSourceBlock(op.node.type));
    if (inserted?.type !== 'insert_node') return;
    return editor.api.above<TElement>({
        match: (node) =>
            node === inserted.node || (node.type === inserted.node.type && !!node.id && node.id === inserted.node.id),
    })?.[0];
}
