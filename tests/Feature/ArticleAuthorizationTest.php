<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;

test('forbids users outside the workspace from updating an article', function () {
    $owner = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Psalm', 'created_by' => $owner->id, 'updated_by' => $owner->id]);
    $article->document()->create(['content' => []]);

    $this->actingAs(User::factory()->create())
        ->patchJson(route('articles.update', [$workspace, $article]), ['content' => [], 'content_version' => 1])
        ->assertForbidden();
});
