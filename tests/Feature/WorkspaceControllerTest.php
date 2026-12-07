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

test('creates and displays a workspace description in the overview', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('workspaces.store'), [
        'name' => 'Berge', 'description' => 'Meine Gipfeltouren', 'icon' => '⛰️',
    ])->assertRedirect();

    $workspace = $user->workspaces()->where('name', 'Berge')->sole();
    expect($workspace->description)->toBe('Meine Gipfeltouren');
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page
        ->where('workspaces', fn ($items) => collect($items)->contains(fn ($item) => $item['id'] === $workspace->id && $item['description'] === 'Meine Gipfeltouren' && $item['icon'] === '⛰️')));
});

test('owners can update or clear descriptions without losing an existing icon', function () {
    $owner = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Berge', 'slug' => 'berge', 'icon' => 'Mountain', 'icon_type' => 'lucide']);
    $workspace->members()->attach($owner, ['role' => 'owner']);

    $this->actingAs($owner)->put(route('workspaces.update', $workspace), ['name' => 'Berge', 'description' => 'Gipfeltouren'])->assertRedirect();
    expect($workspace->fresh()->description)->toBe('Gipfeltouren')->and($workspace->fresh()->icon)->toBe('Mountain')->and($workspace->fresh()->icon_type)->toBe('lucide');
    $this->put(route('workspaces.update', $workspace), ['name' => 'Bergtouren'])->assertRedirect();
    expect($workspace->fresh()->description)->toBe('Gipfeltouren');
    $this->put(route('workspaces.update', $workspace), ['name' => 'Berge', 'description' => null])->assertRedirect();
    expect($workspace->fresh()->description)->toBeNull();
    $this->putJson(route('workspaces.update', $workspace), ['name' => 'Berge', 'description' => str_repeat('a', 2001)])->assertUnprocessable()->assertJsonValidationErrors('description');
});

test('workspace descriptions remain private to workspace members', function () {
    $owner = User::factory()->create();
    $other = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Privat', 'slug' => 'privat', 'description' => 'Privater Inhalt']);
    $workspace->members()->attach($owner, ['role' => 'owner']);

    $this->actingAs($other)->get(route('workspaces.index'))->assertDontSee('Privater Inhalt');
    $this->put(route('workspaces.update', $workspace), ['name' => 'Privat', 'description' => 'Geändert'])->assertForbidden();
    expect($workspace->fresh()->description)->toBe('Privater Inhalt');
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

test('workspace colors can be created, updated, cleared and displayed', function () {
    $owner = User::factory()->create();
    $this->actingAs($owner)->post(route('workspaces.store'), ['name' => 'Farben', 'color' => 'blue'])->assertRedirect();
    $workspace = $owner->workspaces()->where('name', 'Farben')->sole();
    expect($workspace->color)->toBe('blue');
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->where('workspaces', fn ($items) => collect($items)->contains(fn ($item) => $item['id'] === $workspace->id && $item['color'] === 'blue')));
    $this->get(route('workspaces.show', $workspace))->assertInertia(fn ($page) => $page->where('workspace.color', 'blue'));
    $this->put(route('workspaces.update', $workspace), ['name' => 'Farben', 'color' => 'rose'])->assertRedirect();
    expect($workspace->fresh()->color)->toBe('rose');
    $this->put(route('workspaces.update', $workspace), ['name' => 'Farben'])->assertRedirect();
    expect($workspace->fresh()->color)->toBe('rose');
    $this->put(route('workspaces.update', $workspace), ['name' => 'Farben', 'color' => null])->assertRedirect();
    expect($workspace->fresh()->color)->toBeNull();
});

test('workspace colors reject invalid values and cannot be changed by editors', function () {
    $owner = User::factory()->create();
    $editor = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Farben', 'slug' => 'farben', 'color' => 'blue']);
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $workspace->members()->attach($editor, ['role' => 'editor']);

    $this->actingAs($owner)->postJson(route('workspaces.store'), ['name' => 'Ungültig', 'color' => 'invalid'])->assertUnprocessable()->assertJsonValidationErrors('color');
    $this->putJson(route('workspaces.update', $workspace), ['name' => $workspace->name, 'color' => 'invalid'])->assertUnprocessable()->assertJsonValidationErrors('color');
    $this->actingAs($editor)->put(route('workspaces.update', $workspace), ['name' => $workspace->name, 'color' => 'rose'])->assertForbidden();
    expect($workspace->fresh()->color)->toBe('blue');
});
