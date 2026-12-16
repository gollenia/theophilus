<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

test('favorites are personal, workspace scoped, idempotent and removable', function () {
    $workspace = Workspace::factory()->create(['name' => 'Erster', 'slug' => 'erster']);
    $other = Workspace::factory()->create(['name' => 'Zweiter', 'slug' => 'zweiter']);
    $user = User::factory()->create();
    $colleague = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $workspace->members()->attach($colleague, ['role' => 'viewer']);
    $other->members()->attach($user, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Lieblingsseite']);
    $otherArticle = Article::query()->forceCreate(['workspace_id' => $other->id, 'title' => 'Andere Seite']);
    $url = route('articles.favorites.store', [$workspace, $article]);

    $this->post($url)->assertRedirect();
    $this->actingAs($user)->post($url)->assertRedirect();
    $this->post($url)->assertRedirect();
    expect(DB::table('article_favorites')->where('user_id', $user->id)->count())->toBe(1);
    $this->post(route('articles.favorites.store', [$other, $otherArticle]))->assertRedirect();
    $this->get(route('articles.show', [$workspace, $article]))->assertInertia(fn (Assert $page) => $page
        ->has('favorites', 1)->where('favorites.0.id', $article->id)->where('favorites.0.title', 'Lieblingsseite'));
    $this->actingAs($colleague)->get(route('articles.show', [$workspace, $article]))->assertInertia(fn (Assert $page) => $page->has('favorites', 0));
    $this->actingAs($user)->delete(route('articles.favorites.destroy', [$workspace, $article]))->assertRedirect();
    $this->delete(route('articles.favorites.destroy', [$workspace, $article]))->assertRedirect();
    $this->get(route('articles.show', [$workspace, $article]))->assertInertia(fn (Assert $page) => $page->has('favorites', 0));
});

test('users cannot favorite inaccessible or wrong workspace articles', function () {
    $workspace = Workspace::factory()->create(['name' => 'Erster', 'slug' => 'erster']);
    $other = Workspace::factory()->create(['name' => 'Zweiter', 'slug' => 'zweiter']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $other->id, 'title' => 'Privat']);
    $this->actingAs($user)->post(route('articles.favorites.store', [$other, $article]))->assertForbidden();
    $this->post(route('articles.favorites.store', [$workspace, $article]))->assertNotFound();
    expect(DB::table('article_favorites')->count())->toBe(0);
});

test('favoriting refreshes the shared favorites prop through an inertia partial visit', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Favorit']);
    $version = app(HandleInertiaRequests::class)->version(Request::create('/'));

    $this->actingAs($user)->from(route('articles.show', [$workspace, $article]))->withHeaders([
        'X-Inertia' => 'true',
        'X-Inertia-Version' => $version ?? '',
        'X-Inertia-Partial-Component' => 'articles/show',
        'X-Inertia-Partial-Data' => 'favorites',
    ])->followingRedirects()->post(route('articles.favorites.store', [$workspace, $article]))
        ->assertOk()->assertJsonPath('props.favorites.0.id', $article->id);
});

test('public article links include and refresh favorites for the article workspace', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Angepinnt']);
    $url = route('public-articles.show', $article->public_id);
    $version = app(HandleInertiaRequests::class)->version(Request::create('/'));

    $this->actingAs($user)->from($url)->withHeaders([
        'X-Inertia' => 'true',
        'X-Inertia-Version' => $version ?? '',
        'X-Inertia-Partial-Component' => 'articles/show',
        'X-Inertia-Partial-Data' => 'favorites',
    ])->followingRedirects()->post(route('articles.favorites.store', [$workspace, $article]))
        ->assertOk()->assertJsonPath('props.favorites.0.id', $article->id);
    $this->from($url)->followingRedirects()->delete(route('articles.favorites.destroy', [$workspace, $article]))
        ->assertOk()->assertJsonPath('props.favorites', []);
});

test('revoked article shares and deleted articles disappear from favorites', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $owner = User::factory()->create();
    $recipient = User::factory()->create();
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Geteilt']);
    $article->shares()->forceCreate(['invited_by' => $owner->id, 'recipient_user_id' => $recipient->id, 'recipient_email' => $recipient->email, 'permission' => 'view', 'token_hash' => hash('sha256', 'test'), 'accepted_at' => now()]);
    $this->actingAs($recipient)->post(route('articles.favorites.store', [$workspace, $article]))->assertRedirect();
    $this->get(route('articles.show', [$workspace, $article]))->assertInertia(fn (Assert $page) => $page->has('favorites', 1));
    $article->shares()->delete();
    $this->get(route('articles.show', [$workspace, $article]))->assertForbidden();
    $accessible = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Noch geteilt']);
    $accessible->shares()->forceCreate(['invited_by' => $owner->id, 'recipient_user_id' => $recipient->id, 'recipient_email' => $recipient->email, 'permission' => 'view', 'token_hash' => hash('sha256', 'other'), 'accepted_at' => now()]);
    $this->get(route('articles.show', [$workspace, $accessible]))->assertInertia(fn (Assert $page) => $page->has('favorites', 0));
    $this->actingAs($owner)->post(route('articles.favorites.store', [$workspace, $article]))->assertRedirect();
    $article->delete();
    $another = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Andere']);
    $this->get(route('articles.show', [$workspace, $another]))->assertInertia(fn (Assert $page) => $page->has('favorites', 0));
});
