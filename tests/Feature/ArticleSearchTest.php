<?php

use App\Actions\SyncSemanticSearchIndex;
use App\Jobs\GenerateArticleEmbeddings;
use App\Jobs\ReloadArticleSemanticIndex;
use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\DB;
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

test('global bible search finds overlapping references and respects workspace and share access', function () {
    config()->set('services.semantic_search.token', '');
    $user = User::factory()->create();
    $other = User::factory()->create();
    $first = $user->workspaces()->firstOrFail();
    $second = Workspace::factory()->create(['name' => 'Zweiter Workspace', 'slug' => 'zweiter-workspace']);
    $second->members()->attach($user, ['role' => 'viewer']);
    $private = $other->workspaces()->firstOrFail();
    $reference = ['type' => 'bible_reference', 'book' => 'johannes', 'chapter' => 3, 'start' => 14, 'end' => 18, 'label' => 'Johannes 3,14–18', 'translation' => 'sch_esword', 'children' => [['text' => '']]];
    $a = Article::factory()->create(['workspace_id' => $first->id, 'title' => 'Erster Treffer']);
    $a->document()->create(['content' => [['id' => 'ref-1', ...$reference]]]);
    $b = Article::factory()->create(['workspace_id' => $second->id, 'title' => 'Zweiter Treffer']);
    $b->document()->create(['content' => [['id' => 'ref-2', 'type' => 'p', 'children' => [['text' => 'Siehe Joh '], ['text' => '3,16']]]]]);
    $hidden = Article::factory()->create(['workspace_id' => $private->id, 'title' => 'Vertraulich']);
    $hidden->document()->create(['content' => [['id' => 'ref-3', ...$reference]]]);

    $response = $this->actingAs($user)->getJson(route('global-search.index', ['q' => 'Joh 3,16']))->assertOk();
    $response->assertJsonFragment(['article_id' => $a->id, 'block_id' => 'ref-1'])
        ->assertJsonFragment(['article_id' => $b->id, 'block_id' => 'ref-2'])
        ->assertJsonMissing(['article_id' => $hidden->id])
        ->assertJsonFragment(['translation' => 'sch_esword']);
    $this->getJson(route('global-search.index', ['q' => 'Joh 3,16', 'workspace_id' => $second->id]))
        ->assertOk()->assertJsonMissing(['article_id' => $a->id])->assertJsonFragment(['article_id' => $b->id]);
    $this->getJson(route('global-search.index', ['q' => 'Joh 3,16', 'workspace_id' => $private->id]))->assertNotFound();

    $hidden->shares()->forceCreate(['invited_by' => $other->id, 'recipient_user_id' => $user->id, 'recipient_email' => $user->email, 'token_hash' => hash('sha256', 'bible-search-share'), 'permission' => 'view', 'accepted_at' => now()]);
    $this->getJson(route('global-search.index', ['q' => 'Johannes 3,16']))->assertOk()->assertJsonFragment(['article_id' => $hidden->id]);
    $this->getJson(route('global-search.index', ['q' => 'Joh 3,19']))->assertOk()->assertJsonMissing(['article_id' => $a->id]);
});

test('bible references are updated when a document changes and rebuilt for older documents', function () {
    config()->set('services.semantic_search.token', '');
    $user = User::factory()->create();
    $workspace = $user->workspaces()->firstOrFail();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Altes Dokument']);
    $document = $article->document()->create(['content' => [['id' => 'text', 'type' => 'p', 'children' => [['text' => 'Psalm 23,1–4']]]]]);
    $this->assertDatabaseHas('article_bible_references', ['article_id' => $article->id, 'book' => 'psalmen', 'verse_start' => 1, 'verse_end' => 4]);
    $document->update(['content' => [['id' => 'text', 'type' => 'p', 'children' => [['text' => 'Römer 8,2']]]]]);
    $this->assertDatabaseMissing('article_bible_references', ['article_id' => $article->id, 'book' => 'psalmen']);
    $this->assertDatabaseHas('article_bible_references', ['article_id' => $article->id, 'book' => 'roemer']);
    DB::table('article_bible_references')->delete();
    $this->artisan('search:reindex-articles')->assertSuccessful();
    $this->getJson(route('global-search.index', ['q' => 'Römer 8']))->assertUnauthorized();
    $this->actingAs($user)->getJson(route('global-search.index', ['q' => 'Römer 8']))->assertOk()->assertJsonFragment(['article_id' => $article->id]);
});

test('bible reference migration indexes existing documents', function () {
    $user = User::factory()->create();
    $workspace = $user->workspaces()->firstOrFail();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Vorhandenes Dokument']);
    $article->document()->create(['content' => [['id' => 'old-block', 'type' => 'bible_text', 'book' => 'johannes', 'chapter' => 3, 'start' => 16, 'end' => 16, 'label' => 'Johannes 3,16', 'translation' => 'sch_esword', 'children' => [['text' => '']]]]]);

    $migration = require database_path('migrations/2026_12_10_155946_create_article_bible_references_table.php');
    $migration->down();
    $migration->up();

    $this->assertDatabaseHas('article_bible_references', ['article_id' => $article->id, 'block_id' => 'old-block', 'book' => 'johannes', 'verse_start' => 16]);
});
