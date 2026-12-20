<?php

use App\Models\Article;
use App\Models\Collection;
use App\Models\NavigationNode;
use App\Models\User;
use App\Models\Workspace;

test('moves and reorders navigation nodes for a workspace editor', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $firstArticle = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Erstes Dokument']);
    $secondArticle = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Zweites Dokument']);
    $firstNode = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $firstArticle->id, 'position' => 0]);
    $secondNode = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $secondArticle->id, 'position' => 1]);

    $this->actingAs($editor)->put(route('articles.tree.update', $workspace), [
        'items' => [
            ['id' => $secondNode->id, 'parent_id' => null, 'position' => 0],
            ['id' => $firstNode->id, 'parent_id' => $secondNode->id, 'position' => 0],
        ],
    ])->assertRedirect();

    $this->assertDatabaseHas('navigation_nodes', ['id' => $firstNode->id, 'parent_id' => $secondNode->id, 'position' => 0]);
});

test('persists sibling order and returns it in the navigation tree', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $first = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Erste']);
    $second = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Zweite']);
    $firstNode = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $first->id, 'position' => 0]);
    $secondNode = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $second->id, 'position' => 1]);

    $this->actingAs($editor)->put(route('articles.tree.update', $workspace), ['items' => [
        ['id' => $secondNode->id, 'parent_id' => null, 'position' => 0],
        ['id' => $firstNode->id, 'parent_id' => null, 'position' => 1],
    ]])->assertRedirect()->assertSessionHasNoErrors();

    expect($workspace->navigationTree()->pluck('resource_id')->all())->toBe([$second->id, $first->id]);
    $this->assertDatabaseHas('navigation_nodes', ['id' => $secondNode->id, 'position' => 0]);
    $this->assertDatabaseHas('navigation_nodes', ['id' => $firstNode->id, 'position' => 1]);
});

test('moves an article into a collection and removes its navigation node', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Dokument']);
    $collection = Collection::query()->forceCreate(['workspace_id' => $workspace->id, 'name' => 'Projekte']);
    $articleNode = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $article->id]);
    $collectionNode = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Collection::class, 'navigable_id' => $collection->id, 'position' => 1]);

    $this->actingAs($editor)->put(route('articles.tree.update', $workspace), [
        'items' => [
            ['id' => $collectionNode->id, 'parent_id' => null, 'position' => 0],
            ['id' => $articleNode->id, 'parent_id' => $collectionNode->id, 'position' => 0],
        ],
    ])->assertRedirect();

    $this->assertDatabaseHas('articles', ['id' => $article->id, 'collection_id' => $collection->id]);
    $this->assertDatabaseMissing('navigation_nodes', ['id' => $articleNode->id]);
});

test('forbids viewers from reordering the navigation tree', function () {
    $viewer = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Dokument']);
    $node = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $article->id]);

    $this->actingAs($viewer)->put(route('articles.tree.update', $workspace), [
        'items' => [['id' => $node->id, 'parent_id' => null, 'position' => 0]],
    ])->assertForbidden();
});

test('preserves descendants when moving a document to another parent and back to the root', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $nodes = collect(['Ziel', 'Dokument', 'Unterseite'])->map(function ($title) use ($workspace) {
        $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => $title]);

        return NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $article->id]);
    });
    [$target, $document, $child] = $nodes;
    $child->update(['parent_id' => $document->id]);

    foreach ([$target->id, null] as $parentId) {
        $this->actingAs($editor)->put(route('articles.tree.update', $workspace), [
            'items' => [
                ['id' => $target->id, 'parent_id' => null, 'position' => 0],
                ['id' => $document->id, 'parent_id' => $parentId, 'position' => 1],
                ['id' => $child->id, 'parent_id' => $document->id, 'position' => 0],
            ],
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->assertDatabaseHas('navigation_nodes', ['id' => $document->id, 'parent_id' => $parentId]);
        $this->assertDatabaseHas('navigation_nodes', ['id' => $child->id, 'parent_id' => $document->id]);
    }
});

test('rejects cycles and parents from another workspace', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $otherWorkspace = Workspace::query()->create(['name' => 'Anders', 'slug' => 'anders']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Dokument']);
    $childArticle = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Unterseite']);
    $otherArticle = Article::query()->forceCreate(['workspace_id' => $otherWorkspace->id, 'title' => 'Fremd']);
    $node = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $article->id]);
    $child = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $childArticle->id, 'parent_id' => $node->id]);
    $foreign = NavigationNode::query()->forceCreate(['workspace_id' => $otherWorkspace->id, 'navigable_type' => Article::class, 'navigable_id' => $otherArticle->id]);

    foreach ([$child->id, $foreign->id] as $invalidParent) {
        $this->actingAs($editor)->put(route('articles.tree.update', $workspace), ['items' => [
            ['id' => $node->id, 'parent_id' => $invalidParent, 'position' => 0],
            ['id' => $child->id, 'parent_id' => $node->id, 'position' => 0],
        ]])->assertSessionHasErrors('items');

        $this->assertDatabaseHas('navigation_nodes', ['id' => $node->id, 'parent_id' => null]);
        $this->assertDatabaseHas('navigation_nodes', ['id' => $child->id, 'parent_id' => $node->id]);
    }
});

test('does not move a document with children into a collection', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Dokument']);
    $childArticle = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Unterseite']);
    $collection = Collection::query()->forceCreate(['workspace_id' => $workspace->id, 'name' => 'Projekte']);
    $node = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $article->id]);
    $child = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $childArticle->id, 'parent_id' => $node->id]);
    $collectionNode = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Collection::class, 'navigable_id' => $collection->id]);

    $this->actingAs($editor)->put(route('articles.tree.update', $workspace), ['items' => [
        ['id' => $collectionNode->id, 'parent_id' => null, 'position' => 0],
        ['id' => $node->id, 'parent_id' => $collectionNode->id, 'position' => 0],
        ['id' => $child->id, 'parent_id' => $node->id, 'position' => 0],
    ]])->assertSessionHasErrors('items');

    $this->assertDatabaseHas('navigation_nodes', ['id' => $node->id, 'parent_id' => null]);
    $this->assertDatabaseHas('navigation_nodes', ['id' => $child->id, 'parent_id' => $node->id]);
    $this->assertDatabaseHas('articles', ['id' => $article->id, 'collection_id' => null]);
});
