import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildTree, flattenTree, getTreeDropPosition, insertDroppedNodes, moveTreeNode, removeNodes } from '../../../resources/js/components/ui/tree/lib/treeUtils.ts';

const tree = [
    { id: '1', data: {}, children: [{ id: '2', data: {}, children: [{ id: '3', data: {}, children: [] }] }] },
    { id: '4', data: {}, children: [] },
];

test('moves a subtree to another parent and then to the root', () => {
    const moved = moveTreeNode(flattenTree(tree), '2', '4');
    assert.ok(moved);
    assert.equal(moved[1].children?.[0].id, '2');
    assert.equal(moved[1].children?.[0].children?.[0].id, '3');
    const root = moveTreeNode(flattenTree(moved), '2', null);
    assert.ok(root);
    assert.equal(root.find((node) => node.id === '2')?.children?.[0].id, '3');
});

test('rejects missing targets and moves into the same node or its descendants', () => {
    const nodes = flattenTree(tree);
    assert.equal(moveTreeNode(nodes, '2', '2'), null);
    assert.equal(moveTreeNode(nodes, '2', '3'), null);
    assert.equal(moveTreeNode(nodes, '2', 'missing'), null);
    assert.equal(moveTreeNode(nodes, 'missing', null), null);
});

test('chooses before, inside and after zones from the pointer position', () => {
    assert.equal(getTreeDropPosition(102, 100, 40, true), 'before');
    assert.equal(getTreeDropPosition(120, 100, 40, true), 'inside');
    assert.equal(getTreeDropPosition(138, 100, 40, true), 'after');
    assert.equal(getTreeDropPosition(120, 100, 40, false), 'after');
    assert.equal(getTreeDropPosition(102, 100, 40, false), 'before');
});

test('inserts before the first sibling or after a whole subtree', () => {
    const nodes = flattenTree(tree);
    const dragged = nodes.filter((node) => node.id === '4');
    const remaining = removeNodes(nodes, ['4']);
    const before = buildTree(insertDroppedNodes(remaining, dragged, '1', 'before'));
    assert.deepEqual(before.map((node) => node.id), ['4', '1']);
    assert.equal(before[1].children?.[0].children?.[0].id, '3');
    const after = buildTree(insertDroppedNodes(remaining, dragged, '1', 'after'));
    assert.deepEqual(after.map((node) => node.id), ['1', '4']);
    assert.equal(after[0].children?.[0].children?.[0].id, '3');
    const nested = dragged.map((node) => ({ ...node, parentId: '1', depth: 1 }));
    const inside = buildTree(insertDroppedNodes(remaining, nested, '1', 'inside'));
    assert.deepEqual(inside[0].children?.map((node) => node.id), ['4', '2']);
});
