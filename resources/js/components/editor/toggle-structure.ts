import type { PlateEditor } from 'platejs/react';

export type IndentedBlock = { id?: unknown; type?: unknown; indent?: unknown; listStyleType?: unknown };

export function toggleContentIndent(blocks: IndentedBlock[], index: number): number | undefined {
    const depth = blockDepth(blocks[index]);
    for (let previous = index - 1; previous >= 0; previous--) {
        const candidateDepth = blockDepth(blocks[previous]);
        if (candidateDepth < depth && blocks[previous].type === 'toggle') return depth;
        if (candidateDepth < depth && candidateDepth === 0) break;
    }
    return undefined;
}

export function blockDepth(block: IndentedBlock): number {
    const indent = typeof block.indent === 'number' ? block.indent : 0;
    return Math.max(0, indent - (block.listStyleType ? 1 : 0));
}

export function toggleAncestorIndexes(blocks: IndentedBlock[]): number[][] {
    const parents: { index: number; depth: number }[] = [];
    return blocks.map((block, index) => {
        const depth = blockDepth(block);
        while (parents.length && parents[parents.length - 1].depth >= depth) parents.pop();
        const ancestors = parents.map((parent) => parent.index);
        if (block.type === 'toggle') parents.push({ index, depth });
        return ancestors;
    });
}

export type ToggleFrameSegment = { index: number; depth: number; first: boolean; last: boolean };

export function toggleFrameSegments(blocks: IndentedBlock[], open: ReadonlySet<number>): ToggleFrameSegment[][] {
    const ancestors = toggleAncestorIndexes(blocks);
    const memberships = blocks.map((block, index) => {
        const parents = ancestors[index];
        if (!parents.every((parent) => open.has(parent))) return [];
        return block.type === 'toggle' ? [...parents, index] : parents;
    });
    const last = new Map<number, number>();
    memberships.forEach((frames, index) => {
        frames.forEach((frame) => {
            last.set(frame, index);
        });
    });

    return memberships.map((frames, index) =>
        frames.map((frame, depth) => ({
            index: frame,
            depth,
            first: frame === index,
            last: last.get(frame) === index,
        })),
    );
}

export function blockGroupEnd(blocks: IndentedBlock[], index: number): number {
    if (blocks[index]?.type !== 'toggle') return index + 1;
    const depth = blockDepth(blocks[index]);
    let end = index + 1;
    while (end < blocks.length && blockDepth(blocks[end]) > depth) end++;
    return end;
}

export function enclosingToggleIds(blocks: IndentedBlock[], index: number): string[] {
    const ids: string[] = [];
    for (let current = 0; current < index; current++) {
        const block = blocks[current];
        if (block.type === 'toggle' && typeof block.id === 'string' && blockGroupEnd(blocks, current) > index) {
            ids.push(block.id);
        }
    }
    return ids;
}

export function adjacentBlockGroup(blocks: IndentedBlock[], index: number, direction: -1 | 1): number | null {
    const depth = blockDepth(blocks[index]);
    if (direction === 1) {
        const next = blockGroupEnd(blocks, index);
        return next < blocks.length && blockDepth(blocks[next]) === depth ? next : null;
    }
    for (let previous = index - 1; previous >= 0; previous--) {
        const previousDepth = blockDepth(blocks[previous]);
        if (previousDepth < depth) break;
        if (previousDepth === depth) return previous;
    }
    return null;
}
export function moveBlockGroup(
    editor: PlateEditor,
    start: number,
    direction: -1 | 1,
    parent: number[] = [],
    blocks: IndentedBlock[] = editor.children,
): boolean {
    const adjacent = adjacentBlockGroup(blocks, start, direction);
    if (adjacent === null) return false;
    const source = direction === -1 ? start : adjacent;
    const destination = direction === -1 ? adjacent : start;
    const end = blockGroupEnd(blocks, source);
    editor.tf.withoutNormalizing(() => {
        for (let index = 0; index < end - source; index++) {
            editor.tf.moveNodes({ at: [...parent, source + index], to: [...parent, destination + index] });
        }
    });
    return true;
}

export function insertInsideToggle(editor: PlateEditor, insert: () => void): void {
    const path = editor.api.block()?.[1];
    const indent = path ? toggleContentIndent(editor.children, path[0]) : undefined;
    if (!indent) {
        insert();
        return;
    }
    const existing = new Set(editor.children.map((node) => node.id));
    insert();
    editor.tf.withoutNormalizing(() => {
        editor.children.forEach((node, index) => {
            if (node.id && !existing.has(node.id) && !node.indent) {
                editor.tf.setNodes({ indent }, { at: [index] });
            }
        });
    });
}
