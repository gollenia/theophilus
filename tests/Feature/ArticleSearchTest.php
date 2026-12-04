<?php

use App\Actions\SyncSemanticSearchIndex;
use App\Jobs\GenerateArticleEmbeddings;
use App\Jobs\ReloadArticleSemanticIndex;
use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;

test('indexes article document blocks with their heading path', function () {
    config()->set('services.semantic_search.token', 'test-token');
    Queue::fake([GenerateArticleEmbeddings::class]);
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Gnade', 'created_by' => $user->id, 'updated_by' => $user->id]);

    $article->document()->create(['content' => [
        ['id' => 'heading', 'type' => 'h1', 'children' => [['text' => 'Gnade']]],
        ['id' => 'body', 'type' => 'p', 'children' => [['text' => 'Gnade ist ein Geschenk.']]],
    ]]);

    $this->assertDatabaseHas('article_search_segments', [
        'article_id' => $article->id,
        'block_id' => 'body',
        'heading_path' => 'Gnade',
        'plain_text' => 'Gnade ist ein Geschenk.',
    ]);
    Queue::assertPushed(GenerateArticleEmbeddings::class, fn (GenerateArticleEmbeddings $job): bool => $job->articleId === $article->id);
});

test('indexes the source of a music block', function () {
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Musik', 'slug' => 'musik']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Lied', 'created_by' => $user->id, 'updated_by' => $user->id]);
    $article->document()->create(['content' => [['id' => 'music-1', 'type' => 'music', 'chordpro' => '[C]Halleluja', 'children' => [['text' => '']]]]]);

    $this->assertDatabaseHas('article_search_segments', ['article_id' => $article->id, 'block_id' => 'music-1', 'plain_text' => '[C]Halleluja']);
});

test('rebuilds article search segments for existing documents', function () {
    Queue::fake([GenerateArticleEmbeddings::class]);
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Gnade', 'created_by' => $user->id, 'updated_by' => $user->id]);
    $article->document()->create(['content' => [
        ['id' => 'body', 'type' => 'p', 'children' => [['text' => 'Bestehender Inhalt.']]],
    ]]);

    $this->artisan('search:reindex-articles')->assertSuccessful();

    $this->assertDatabaseHas('article_search_segments', [
        'article_id' => $article->id,
        'plain_text' => 'Bestehender Inhalt.',
    ]);
});

test('searches indexed article sections within the current workspace', function () {
    Queue::fake([GenerateArticleEmbeddings::class]);
    Http::fake(['http://127.0.0.1:8081/internal/search' => Http::failedConnection()]);
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Paulus', 'created_by' => $user->id, 'updated_by' => $user->id]);
    $article->document()->create(['content' => [
        ['id' => 'heading', 'type' => 'h2', 'children' => [['text' => 'Die Gnade Gottes']]],
        ['id' => 'body', 'type' => 'p', 'children' => [['text' => 'Paulus beschreibt die Gnade als Geschenk.']]],
    ]]);

    $this->actingAs($user)
        ->getJson(route('articles.search', $workspace).'?q=Gnade')
        ->assertOk()
        ->assertJsonPath('data.0.article_id', $article->id)
        ->assertJsonPath('data.0.heading_path', 'Die Gnade Gottes');
});

test('searches article titles when no search segments exist and semantic search is unavailable', function () {
    config()->set('services.semantic_search.token', '');
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Römerbrief', 'created_by' => $user->id, 'updated_by' => $user->id]);

    $this->actingAs($user)
        ->getJson(route('articles.search', $workspace).'?q=Römer')
        ->assertOk()
        ->assertJsonPath('data.0.article_id', $article->id)
        ->assertJsonPath('data.0.title', 'Römerbrief')
        ->assertJsonPath('data.0.excerpt', '')
        ->assertJsonPath('semantic_search_failed', false);
});

test('reports semantic search failure while preserving keyword results', function () {
    config()->set('services.semantic_search.token', 'test-token');
    Http::fake([
        '*/internal/health' => Http::response(['initialized' => true]),
        '*/internal/search' => Http::response([], 503),
    ]);
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Römerbrief', 'created_by' => $user->id, 'updated_by' => $user->id]);

    $this->actingAs($user)->getJson(route('articles.search', $workspace).'?q=Römer')
        ->assertOk()->assertJsonPath('data.0.article_id', $article->id)->assertJsonPath('semantic_search_failed', true);
});

test('reports a healthy semantic search without an error', function () {
    config()->set('services.semantic_search.token', 'test-token');
    Http::fake(['*/internal/health' => Http::response(['initialized' => true]), '*/internal/search' => Http::response(['results' => []])]);
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($user, ['role' => 'viewer']);

    $this->actingAs($user)->getJson(route('articles.search', $workspace).'?q=Gnade')
        ->assertOk()->assertJsonPath('semantic_search_failed', false);
});

test('does not search a workspace the user does not belong to', function () {
    Http::fake(['http://127.0.0.1:8081/internal/search' => Http::failedConnection()]);
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Intern', 'slug' => 'intern']);

    $this->actingAs($user)
        ->getJson(route('articles.search', $workspace).'?q=Gnade')
        ->assertNotFound();
});

test('queues a semantic index reload after the search service restarts', function () {
    Queue::fake();
    config()->set('services.semantic_search.token', 'test-token');
    Http::fake([
        'http://127.0.0.1:8081/internal/health' => Http::response(['initialized' => false]),
        'http://127.0.0.1:8081/internal/search' => Http::response(['results' => []]),
    ]);
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($user, ['role' => 'viewer']);

    $this->actingAs($user)
        ->getJson(route('articles.search', $workspace).'?q=Gnade')
        ->assertOk();

    Queue::assertPushed(ReloadArticleSemanticIndex::class);
});

test('persists and synchronizes embeddings for indexed article sections', function () {
    Queue::fake([GenerateArticleEmbeddings::class]);
    Http::fake([
        'http://127.0.0.1:8081/internal/embed/passages' => Http::response([['id' => '1', 'vector' => [0.1, 0.2, 0.3]]]),
        'http://127.0.0.1:8081/internal/index/delete-article' => Http::response(),
        'http://127.0.0.1:8081/internal/index/upsert' => Http::response(),
    ]);
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Gnade', 'created_by' => $user->id, 'updated_by' => $user->id]);
    $article->document()->create(['content' => [
        ['id' => 'body', 'type' => 'p', 'children' => [['text' => 'Gnade ist ein Geschenk.']]],
    ]]);

    (new GenerateArticleEmbeddings($article->id))->handle(app(SyncSemanticSearchIndex::class));

    $this->assertDatabaseHas('article_search_embeddings', ['article_search_segment_id' => $article->searchSegments()->value('id'), 'dimension' => 3]);
    Http::assertSent(fn ($request): bool => $request->url() === 'http://127.0.0.1:8081/internal/index/upsert');
});

test('requires a search query with at least two characters', function () {
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($user, ['role' => 'viewer']);

    $this->actingAs($user)
        ->getJson(route('articles.search', $workspace).'?q=a')
        ->assertUnprocessable()
        ->assertInvalid(['q']);
});
