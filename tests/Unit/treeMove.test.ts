import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flattenTree, moveTreeNode } from '../../resources/js/components/ui/tree/lib/treeUtils.ts';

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
