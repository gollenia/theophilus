<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use App\Services\ArticlePublicId;
use Illuminate\Http\Request;
use Inertia\Testing\AssertableInertia as Assert;

test('public article links use unique stable identifiers and enforce document access', function () {
    $workspace = Workspace::factory()->create(['name' => 'Privat', 'slug' => 'privat']);
    $owner = User::factory()->create();
    $other = User::factory()->create();
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Seite']);
    $copy = $article->replicate();
    $copy->save();
    $id = $article->public_id;

    expect($id)->toMatch('/\A[A-Za-z0-9_-]{22}\z/')->and($copy->public_id)->not->toBe($id);
    $this->actingAs($other)->get(route('public-articles.show', $id))->assertForbidden();
    $this->actingAs($owner)->get(route('public-articles.show', $id))->assertOk()->assertInertia(fn (Assert $page) => $page->where('article.id', $article->id));
    $article->update(['title' => 'Umbenannt']);
    expect($article->fresh()->public_id)->toBe($id);
    $this->get(route('articles.show', [$workspace, $article]))->assertOk()->assertInertia(fn (Assert $page) => $page->where('article.public_id', $id));
    $version = app(HandleInertiaRequests::class)->version(Request::create('/'));
    $this->withHeaders(['X-Inertia' => 'true', 'X-Inertia-Version' => $version ?? ''])->get(route('articles.show', [$workspace, $article]))
        ->assertOk()->assertJsonPath('url', route('public-articles.show', $id, false));
});

test('public block links resolve the block and keep document permissions', function () {
    $workspace = Workspace::factory()->create(['name' => 'Privat', 'slug' => 'privat']);
    $owner = User::factory()->create();
    $other = User::factory()->create();
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Seite']);
    $article->document()->create(['content' => [['id' => 'block-1', 'type' => 'p', 'children' => [['text' => 'Text']]]]]);
    $url = route('public-articles.blocks.show', [$article->public_id, 'block-1']);

    $this->actingAs($other)->getJson($url)->assertForbidden();
    $this->actingAs($owner)->getJson($url)->assertOk()->assertJsonPath('block.id', 'block-1')->assertJsonPath('article', $article->id)->assertJsonPath('workspace', $workspace->slug);
    $this->getJson(route('public-articles.blocks.show', [$article->public_id, 'missing']))->assertNotFound();
    $this->get(route('public-articles.print', $article->public_id))->assertOk();
});

test('public identifiers are reversible and reject invalid or noncanonical encodings', function () {
    $uuid = '7f4a8c21-3b9e-4e16-a502-91dcf208b6a7';
    $id = ArticlePublicId::encode($uuid);

    expect($id)->toHaveLength(22)->and(ArticlePublicId::decode($id))->toBe($uuid)
        ->and(ArticlePublicId::decode('invalid'))->toBeNull()
        ->and(ArticlePublicId::decode(substr($id, 0, 21).'!'))->toBeNull()
        ->and(ArticlePublicId::decode(substr($id, 0, 21).'x'))->toBeNull();
});
