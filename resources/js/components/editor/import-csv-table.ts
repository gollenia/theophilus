import { KEYS, type TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';

export function replaceTableFromCsv(
    editor: PlateEditor,
    target: TElement,
    rows: string[][],
    header: boolean,
): TElement | null {
    const path = editor.api.findPath(target);
    const entry = path
        ? editor.api.node<TElement>(path)
        : typeof target.id === 'string'
          ? editor.api.node<TElement>({ at: [], match: { id: target.id } })
          : undefined;
    if (!entry || entry[0].type !== editor.getType(KEYS.table) || rows.length === 0 || rows[0].length === 0)
        return null;
    const { children: _children, colSizes: _colSizes, ...properties } = entry[0];
    const replacement: TElement = {
        ...properties,
        highlightHeader: header,
        children: rows.map((row, rowIndex) => ({
            type: editor.getType(KEYS.tr),
            children: row.map((text) => ({
                type: editor.getType(header && rowIndex === 0 ? KEYS.th : KEYS.td),
                children: [{ type: editor.getType(KEYS.p), children: [{ text }] }],
            })),
        })),
    };
    editor.tf.withNewBatch(() =>
        editor.tf.withoutNormalizing(() => {
            editor.tf.removeNodes({ at: entry[1] });
            editor.tf.insertNodes(replacement, { at: entry[1] });
        }),
    );
    return editor.api.node<TElement>(entry[1])?.[0] ?? null;
}
