import { KEYS, type TElement, type Value } from 'platejs';
import type { PlateEditor } from 'platejs/react';

export type TextSnapshot = { requestId: number; index: number; blockId?: string; text: string };
export type SmoothedBlock = { id: number; text: string };

export function plainParagraphText(node: TElement): string | null {
    if (node.type !== KEYS.p || node.listStyleType || node.children.length !== 1) return null;
    const leaf = node.children[0];
    if (!('text' in leaf) || typeof leaf.text !== 'string' || Object.keys(leaf).some((key) => key !== 'text'))
        return null;
    return leaf.text.trim() ? leaf.text : null;
}

export function collectPlainParagraphs(nodes: Value, target?: TElement): TextSnapshot[] {
    return nodes.flatMap((node, index) => {
        if (target && node !== target && (!target.id || node.id !== target.id)) return [];
        const text = plainParagraphText(node);
        return text === null
            ? []
            : [{ requestId: index, index, blockId: typeof node.id === 'string' ? node.id : undefined, text }];
    });
}

export function applySmoothedText(editor: PlateEditor, snapshots: TextSnapshot[], results: SmoothedBlock[]): boolean {
    const replacements = snapshots.map((snapshot) => {
        const index = snapshot.blockId
            ? editor.children.findIndex((node) => node.id === snapshot.blockId)
            : snapshot.index;
        const node = editor.children[index];
        const result = results.find((item) => item.id === snapshot.requestId);
        if (!node || plainParagraphText(node) !== snapshot.text || !result || typeof result.text !== 'string')
            return null;
        return { index, snapshot, text: result.text };
    });
    if (replacements.some((item) => item === null)) return false;
    editor.tf.withNewBatch(() =>
        editor.tf.withoutNormalizing(() => {
            for (const replacement of replacements) {
                if (!replacement || replacement.text === replacement.snapshot.text) continue;
                const path = [replacement.index, 0];
                editor.tf.insertText(replacement.text, {
                    at: { anchor: { path, offset: 0 }, focus: { path, offset: replacement.snapshot.text.length } },
                });
            }
        }),
    );
    return true;
}
