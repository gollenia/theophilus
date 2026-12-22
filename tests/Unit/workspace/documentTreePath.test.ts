import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ArticleTreeItem } from '../../../resources/js/components/workspace/types.ts';
import { documentTreePath, toArticleTreeNodes } from '../../../resources/js/lib/articleTree.ts';

function article(id: number, title: string, children: ArticleTreeItem[] = []): ArticleTreeItem {
    return { id, resource_id: id + 100, type: 'article', title, children };
}

test('copies the workspace and nested page titles in their current tree order', () => {
    const nodes = toArticleTreeNodes([article(1, 'Eltern', [article(2, 'Kind', [article(3, 'Enkel')])])]);
    assert.equal(documentTreePath(nodes, 'Privat', '3', 'Ohne Titel'), 'Privat/Eltern/Kind/Enkel');
    assert.equal(documentTreePath(nodes, 'Privat', '1', 'Ohne Titel'), 'Privat/Eltern');
    assert.equal(documentTreePath(nodes, 'Privat', 'missing', 'Ohne Titel'), null);
});

test('uses the visible title and labels untitled pages consistently', () => {
    const nodes = toArticleTreeNodes([article(1, '', [article(2, 'Alt')])]);
    assert.equal(documentTreePath(nodes, 'Privat', '2', 'Ohne Titel', 102, 'Neu'), 'Privat/Ohne Titel/Neu');
    assert.equal(documentTreePath(nodes, 'Privat', '2', 'Ohne Titel', 102, ''), 'Privat/Ohne Titel/Ohne Titel');
});

test('localizes only missing titles and preserves workspace and page names', () => {
    const nodes = toArticleTreeNodes([article(1, 'Überblick', [article(2, ' ')])]);
    assert.equal(documentTreePath(nodes, 'Büro', '2', 'Untitled'), 'Büro/Überblick/Untitled');
});
