<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;

test('allows an editor to set an emoji icon on an article', function () {
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Kochen', 'slug' => 'kochen']);
    $workspace->members()->attach($user, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Pasta', 'created_by' => $user->id, 'updated_by' => $user->id]);

    $this->actingAs($user)
        ->put(route('articles.icon.update', [$workspace, $article]), ['icon_type' => 'emoji', 'icon' => '🍝'])
        ->assertRedirect();

    $this->assertDatabaseHas('articles', ['id' => $article->id, 'icon_type' => 'emoji', 'icon' => '🍝']);
});
