<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;

test('editors can discuss and resolve a block and viewers can read it', function () {
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Test']);
    $this->actingAs($editor);
    $root = $this->postJson(route('articles.comments.store', [$workspace, $article]), ['block_id' => 'block-1', 'body' => 'Hallo'])->assertCreated()->json('id');
    $this->postJson(route('articles.comments.store', [$workspace, $article]), ['block_id' => 'block-1', 'parent_id' => $root, 'body' => 'Antwort'])->assertCreated();
    $this->actingAs($viewer)->getJson(route('articles.comments.index', [$workspace, $article, 'block_id' => 'block-1']))->assertOk()->assertJsonPath('0.replies.0.body', 'Antwort');
    $this->getJson(route('articles.comments.summary', [$workspace, $article]))->assertOk()->assertJsonPath('0.block_id', 'block-1')->assertJsonPath('0.total', 1)->assertJsonPath('0.open_count', 1);
    $this->postJson(route('articles.comments.store', [$workspace, $article]), ['block_id' => 'block-1', 'body' => 'Nein'])->assertForbidden();
    $this->patchJson(route('articles.comments.update', [$workspace, $article, $root]), ['resolved' => true])->assertForbidden();
    $resolved = $this->actingAs($editor)->patchJson(route('articles.comments.update', [$workspace, $article, $root]), ['resolved' => true])->assertOk();
    expect($resolved->json('resolved_at'))->not->toBeNull();
    $this->getJson(route('articles.comments.summary', [$workspace, $article]))->assertOk()->assertJsonPath('0.total', 1)->assertJsonPath('0.open_count', 0);
    $this->postJson(route('articles.comments.store', [$workspace, $article]), ['block_id' => 'block-1', 'parent_id' => $root, 'body' => 'Zu spät'])->assertUnprocessable();
    $this->patchJson(route('articles.comments.update', [$workspace, $article, $root]), ['resolved' => false])->assertOk()->assertJsonPath('resolved_at', null);
});

test('comments cannot be accessed across workspaces or attached to another block', function () {
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $other = Workspace::factory()->create(['name' => 'Andere', 'slug' => 'andere']);
    $workspace->members()->attach($user, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Test']);
    $otherArticle = Article::query()->forceCreate(['workspace_id' => $other->id, 'title' => 'Andere']);
    $this->actingAs($user);
    $root = $this->postJson(route('articles.comments.store', [$workspace, $article]), ['block_id' => 'a', 'body' => 'Hallo'])->assertCreated()->json('id');
    $this->postJson(route('articles.comments.store', [$workspace, $article]), ['block_id' => 'b', 'parent_id' => $root, 'body' => 'Antwort'])->assertUnprocessable();
    $this->getJson(route('articles.comments.index', [$other, $otherArticle, 'block_id' => 'a']))->assertForbidden();
    $this->getJson(route('articles.comments.summary', [$other, $otherArticle]))->assertForbidden();
});
