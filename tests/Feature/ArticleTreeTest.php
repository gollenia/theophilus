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
