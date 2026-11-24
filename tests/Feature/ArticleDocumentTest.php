<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;

test('stores a document update with an incremented version for an editor', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Notiz', 'created_by' => $editor->id, 'updated_by' => $editor->id]);
    $article->document()->create(['content' => []]);

    $this->actingAs($editor)
        ->patchJson(route('articles.update', [$workspace, $article]), ['content' => [['type' => 'p', 'children' => [['text' => 'Hallo']]]], 'content_version' => 1])
        ->assertOk()
        ->assertJsonPath('content_version', 2);

    expect($article->document->fresh()->content)->toBe([['type' => 'p', 'children' => [['text' => 'Hallo']]]]);
});
