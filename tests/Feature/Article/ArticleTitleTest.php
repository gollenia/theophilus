<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;

test('stores an updated title for an editor', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Notiz', 'created_by' => $editor->id, 'updated_by' => $editor->id]);

    $this->actingAs($editor)
        ->put(route('articles.update', [$workspace, $article]), ['title' => 'Neue Notiz'])
        ->assertRedirect();

    expect($article->fresh()->title)->toBe('Neue Notiz');
});

test('returns the updated title as json when requested by the table', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Notiz']);

    $this->actingAs($editor)->putJson(route('articles.update', [$workspace, $article]), ['title' => 'Neue Notiz'])
        ->assertOk()
        ->assertJsonPath('title', 'Neue Notiz');
});
