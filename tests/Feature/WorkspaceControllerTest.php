<?php

use App\Jobs\GenerateArticleEmbeddings;
use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\Queue;

test('allows an owner to rename a workspace and change its icon', function () {
    $owner = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($owner, ['role' => 'owner']);

    $this->actingAs($owner)
        ->put(route('workspaces.update', $workspace), ['name' => 'Bibelstudium', 'icon' => '📖'])
        ->assertRedirect();

    $this->assertDatabaseHas('workspaces', [
        'id' => $workspace->id,
        'name' => 'Bibelstudium',
        'icon' => '📖',
        'slug' => 'theologie',
    ]);
});

test('forbids an editor from managing a workspace', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($editor, ['role' => 'editor']);

    $this->actingAs($editor)
        ->put(route('workspaces.update', $workspace), ['name' => 'Bibelstudium'])
        ->assertForbidden();

    $this->actingAs($editor)
        ->delete(route('workspaces.destroy', $workspace))
        ->assertForbidden();

    $this->assertModelExists($workspace);
});

test('permanently deletes a workspace and its articles for an owner', function () {
    $owner = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::query()->forceCreate([
        'workspace_id' => $workspace->id,
        'title' => 'Genesis',
        'created_by' => $owner->id,
        'updated_by' => $owner->id,
    ]);
    Queue::fake([GenerateArticleEmbeddings::class]);

    $this->actingAs($owner)
        ->delete(route('workspaces.destroy', $workspace))
        ->assertRedirect(route('workspaces.index'));

    $this->assertModelMissing($workspace);
    $this->assertDatabaseMissing('articles', ['id' => $article->id]);
    Queue::assertPushed(GenerateArticleEmbeddings::class, fn (GenerateArticleEmbeddings $job): bool => $job->articleId === $article->id);
});
