<?php

use App\Jobs\GenerateArticleEmbeddings;
use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;

test('workspace overview shows six recent accessible documents across workspaces including collection entries', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();
    $first = Workspace::query()->create(['name' => 'Erster', 'slug' => 'erster']);
    $second = Workspace::query()->create(['name' => 'Zweiter', 'slug' => 'zweiter']);
    $private = Workspace::query()->create(['name' => 'Fremd', 'slug' => 'fremd']);
    $first->members()->attach($user, ['role' => 'owner']);
    $second->members()->attach($user, ['role' => 'viewer']);
    $private->members()->attach($other, ['role' => 'owner']);
    $collection = $second->collections()->create(['name' => 'Sammlung']);
    $articles = collect(range(1, 7))->map(fn (int $number) => Article::factory()->create([
        'workspace_id' => $number === 7 ? $second->id : $first->id,
        'collection_id' => $number === 7 ? $collection->id : null,
        'title' => 'Dokument '.$number,
    ]));
    foreach ($articles as $index => $article) {
        DB::table('article_visits')->insert(['user_id' => $user->id, 'article_id' => $article->id, 'visited_at' => now()->subMinutes(20 - $index)]);
    }
    $shared = Article::factory()->create(['workspace_id' => $private->id, 'title' => 'Geteilt']);
    $shared->shares()->forceCreate(['invited_by' => $other->id, 'recipient_user_id' => $user->id, 'recipient_email' => $user->email, 'token_hash' => hash('sha256', 'recent-share'), 'permission' => 'view', 'accepted_at' => now()]);
    $revoked = Article::factory()->create(['workspace_id' => $private->id, 'title' => 'Nicht mehr geteilt']);
    $template = Article::factory()->create(['workspace_id' => $first->id, 'title' => 'Vorlage', 'is_template' => true]);
    $deleted = Article::factory()->create(['workspace_id' => $first->id, 'title' => 'Gelöscht']);
    Queue::fake([GenerateArticleEmbeddings::class]);
    $deleted->delete();
    foreach ([$shared, $revoked, $template, $deleted] as $article) {
        DB::table('article_visits')->insert(['user_id' => $user->id, 'article_id' => $article->id, 'visited_at' => now()]);
    }
    DB::table('article_visits')->insert(['user_id' => $other->id, 'article_id' => $articles[0]->id, 'visited_at' => now()]);

    $this->actingAs($user)->get(route('workspaces.index'))->assertOk()->assertInertia(fn ($page) => $page
        ->has('recentArticles', 6)
        ->where('recentArticles.0.id', $shared->id)
        ->where('recentArticles.1.id', $articles[6]->id)
        ->where('recentArticles.1.workspace.name', 'Zweiter')
        ->where('recentArticles.1.public_id', $articles[6]->public_id)
        ->where('recentArticles.5.id', $articles[2]->id));

    $this->getJson(route('public-articles.last-visited'))->assertExactJson(['public_id' => $shared->public_id]);
    $this->getJson(route('public-articles.last-visited', ['exclude' => $shared->id]))
        ->assertExactJson(['public_id' => $articles[6]->public_id]);

    $shared->shares()->delete();
    $this->getJson(route('public-articles.last-visited'))->assertExactJson(['public_id' => $articles[6]->public_id]);
    $this->actingAs($other)->getJson(route('public-articles.last-visited'))->assertExactJson(['public_id' => null]);
    $this->actingAs($user);
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page
        ->has('recentArticles', 6)->where('recentArticles.0.id', $articles[6]->id));
});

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
