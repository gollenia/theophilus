<?php

use App\Actions\SyncSemanticSearchIndex;
use App\Jobs\GenerateArticleEmbeddings;
use App\Jobs\ReloadArticleSemanticIndex;
use App\Models\Article;
use App\Models\Collection;
use App\Models\NavigationNode;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Database\Events\QueryExecuted;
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
        ->assertJsonPath('data.0.heading_path', 'Die Gnade Gottes')
        ->assertJsonPath('data.0.block_id', 'heading')
        ->assertJsonPath('data.0.preview', 'Die Gnade Gottes Paulus beschreibt die Gnade als Geschenk.');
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
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Gnade', 'created_by' => $user->id, 'updated_by' => $user->id]);
    $article->document()->create(['content' => [
        ['id' => 'body', 'type' => 'p', 'children' => [['text' => 'Gnade ist ein Geschenk.']]],
    ]]);

    Http::fake([
        'http://127.0.0.1:8081/internal/embed/passages' => Http::response([['id' => (string) $article->searchSegments()->value('id'), 'vector' => [0.1, 0.2, 0.3]]]),
        'http://127.0.0.1:8081/internal/index/delete-article' => Http::response(),
        'http://127.0.0.1:8081/internal/index/upsert' => Http::response(),
        'http://127.0.0.1:8081/internal/index/reload' => Http::response(),
    ]);

    (new GenerateArticleEmbeddings($article->id))->handle(app(SyncSemanticSearchIndex::class));

    $this->assertDatabaseHas('article_search_embeddings', ['article_search_segment_id' => $article->searchSegments()->value('id'), 'dimension' => 3]);
    Http::assertSent(fn ($request): bool => $request->url() === 'http://127.0.0.1:8081/internal/index/upsert');
    app(SyncSemanticSearchIndex::class)->reload();
    Http::assertSent(function ($request): bool {
        if ($request->url() !== 'http://127.0.0.1:8081/internal/index/reload') {
            return false;
        }

        $vector = $request->data()[0]['vector'] ?? [];

        return count($vector) === 3 && abs($vector[0] - 0.1) < 0.00001 && abs($vector[1] - 0.2) < 0.00001 && abs($vector[2] - 0.3) < 0.00001;
    });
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

test('book searches find references across chapters and respect book numbers and access', function () {
    config()->set('services.semantic_search.token', '');
    $user = User::factory()->create();
    $other = User::factory()->create();
    $workspace = $user->workspaces()->firstOrFail();
    $private = $other->workspaces()->firstOrFail();

    foreach ([['1samuel', 25, $workspace], ['2samuel', 3, $workspace], ['1samuel', 10, $private], ['1koenige', 1, $workspace]] as [$book, $chapter, $owner]) {
        $article = Article::factory()->create(['workspace_id' => $owner->id, 'title' => 'Eintrag '.$book.$chapter]);
        $article->document()->create(['content' => [[
            'id' => 'ref-'.$book.$chapter, 'type' => 'bible_reference', 'book' => $book, 'chapter' => $chapter,
            'start' => 1, 'end' => 5, 'label' => $book.' '.$chapter.',1–5', 'children' => [['text' => '']],
        ]]]);
    }

    $first = Article::where('title', 'Eintrag 1samuel25')->sole();
    $second = Article::where('title', 'Eintrag 2samuel3')->sole();
    $hidden = Article::where('title', 'Eintrag 1samuel10')->sole();
    $otherBook = Article::where('title', 'Eintrag 1koenige1')->sole();

    $this->actingAs($user)->getJson(route('global-search.index', ['q' => 'Samuel']))->assertOk()
        ->assertJsonFragment(['article_id' => $first->id, 'block_id' => 'ref-1samuel25'])
        ->assertJsonFragment(['article_id' => $second->id, 'block_id' => 'ref-2samuel3'])
        ->assertJsonMissing(['article_id' => $hidden->id])->assertJsonMissing(['article_id' => $otherBook->id]);
    $this->getJson(route('global-search.index', ['q' => '1. Samuel']))->assertOk()
        ->assertJsonFragment(['article_id' => $first->id, 'block_id' => 'ref-1samuel25'])
        ->assertJsonMissing(['article_id' => $second->id])->assertJsonMissing(['article_id' => $hidden->id]);
    $this->getJson(route('global-search.index', ['q' => '1 Sam']))->assertOk()
        ->assertJsonFragment(['article_id' => $first->id, 'block_id' => 'ref-1samuel25']);
});

test('search filters by page hierarchy including collection entries and never exposes private pages', function () {
    config()->set('services.semantic_search.token', '');
    $user = User::factory()->create();
    $other = User::factory()->create();
    $workspace = $user->workspaces()->firstOrFail();
    $private = $other->workspaces()->firstOrFail();
    $parent = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Bereich']);
    $child = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Gnade Unterseite']);
    $outside = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Gnade außerhalb']);
    $hidden = Article::factory()->create(['workspace_id' => $private->id, 'title' => 'Gnade geheim']);
    $collection = Collection::factory()->create(['workspace_id' => $workspace->id, 'name' => 'Sammlung']);
    $entry = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Gnade Eintrag']);
    $root = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $parent->id, 'position' => 0]);
    NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'parent_id' => $root->id, 'navigable_type' => Article::class, 'navigable_id' => $child->id, 'position' => 0]);
    NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'parent_id' => $root->id, 'navigable_type' => Collection::class, 'navigable_id' => $collection->id, 'position' => 1]);

    $this->actingAs($user)->getJson(route('global-search.index', ['q' => 'Gnade', 'parent_id' => $parent->id]))->assertOk()
        ->assertJsonFragment(['article_id' => $child->id])->assertJsonFragment(['article_id' => $entry->id])
        ->assertJsonMissing(['article_id' => $outside->id])->assertJsonMissing(['article_id' => $hidden->id]);
    $this->getJson(route('global-search.index', ['q' => 'Gnade', 'parent_id' => $hidden->id]))->assertNotFound();
    $privateChild = Article::factory()->create(['workspace_id' => $private->id, 'title' => 'Gnade privates Kind']);
    $privateRoot = NavigationNode::query()->forceCreate(['workspace_id' => $private->id, 'navigable_type' => Article::class, 'navigable_id' => $hidden->id, 'position' => 0]);
    NavigationNode::query()->forceCreate(['workspace_id' => $private->id, 'parent_id' => $privateRoot->id, 'navigable_type' => Article::class, 'navigable_id' => $privateChild->id, 'position' => 0]);
    $hidden->shares()->forceCreate(['invited_by' => $other->id, 'recipient_user_id' => $user->id, 'recipient_email' => $user->email, 'token_hash' => hash('sha256', 'search-parent-share'), 'permission' => 'view', 'accepted_at' => now()]);
    $this->getJson(route('global-search.index', ['q' => 'Gnade', 'parent_id' => $hidden->id]))->assertOk()
        ->assertJsonFragment(['article_id' => $hidden->id])->assertJsonMissing(['article_id' => $privateChild->id]);
});

test('the page filter traverses only the selected subtree and follows moves without caching', function () {
    config()->set('services.semantic_search.token', '');
    $user = User::factory()->create();
    $workspace = $user->workspaces()->firstOrFail();
    $root = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Bereich']);
    $middle = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Ordner']);
    $deep = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Gesucht tief']);
    $outside = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Gesucht außerhalb']);
    $collection = Collection::factory()->create(['workspace_id' => $workspace->id, 'name' => 'Sammlung']);
    $entry = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Gesucht Eintrag']);
    $rootNode = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $root->id, 'position' => 0]);
    $middleNode = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'parent_id' => $rootNode->id, 'navigable_type' => Article::class, 'navigable_id' => $middle->id, 'position' => 0]);
    $deepNode = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'parent_id' => $middleNode->id, 'navigable_type' => Article::class, 'navigable_id' => $deep->id, 'position' => 0]);
    NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'parent_id' => $middleNode->id, 'navigable_type' => Collection::class, 'navigable_id' => $collection->id, 'position' => 1]);
    NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $outside->id, 'position' => 1]);
    $recursiveQueries = [];
    DB::listen(function (QueryExecuted $query) use (&$recursiveQueries): void {
        if (str_starts_with(strtolower(ltrim($query->sql)), 'with recursive')) {
            $recursiveQueries[] = ['sql' => $query->sql, 'bindings' => $query->bindings];
        }
    });
    $url = route('global-search.index', ['q' => 'Gesucht', 'parent_id' => $root->id]);

    $this->actingAs($user)->getJson($url)->assertOk()->assertJsonFragment(['article_id' => $deep->id])
        ->assertJsonFragment(['article_id' => $entry->id])->assertJsonMissing(['article_id' => $outside->id]);
    expect($recursiveQueries)->toHaveCount(1);
    $nodes = DB::select($recursiveQueries[0]['sql'], $recursiveQueries[0]['bindings']);
    expect($nodes)->toHaveCount(4);
    $deepNode->update(['parent_id' => null]);
    $this->getJson($url)->assertOk()->assertJsonMissing(['article_id' => $deep->id])->assertJsonFragment(['article_id' => $entry->id]);
    $this->getJson(route('global-search.index', ['q' => 'Gesucht', 'parent_id' => $entry->id]))->assertOk()
        ->assertJsonFragment(['article_id' => $entry->id])->assertJsonMissing(['article_id' => $deep->id]);
});

test('the page filter tolerates a cycle in navigation data without including other branches', function () {
    config()->set('services.semantic_search.token', '');
    $user = User::factory()->create();
    $workspace = $user->workspaces()->firstOrFail();
    $root = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Bereich']);
    $child = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Gesucht']);
    $rootNode = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $root->id, 'position' => 0]);
    $childNode = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'parent_id' => $rootNode->id, 'navigable_type' => Article::class, 'navigable_id' => $child->id, 'position' => 0]);
    $rootNode->update(['parent_id' => $childNode->id]);

    $this->actingAs($user)->getJson(route('global-search.index', ['q' => 'Gesucht', 'parent_id' => $root->id]))
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonFragment(['article_id' => $child->id]);
});

test('the page filter continues when a recursive query reaches its iteration limit', function () {
    config()->set('services.semantic_search.token', '');
    $user = User::factory()->create();
    $workspace = $user->workspaces()->firstOrFail();
    $root = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Bereich']);
    $middle = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Ordner']);
    $deep = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Gesucht']);
    $rootNode = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $root->id, 'position' => 0]);
    $middleNode = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'parent_id' => $rootNode->id, 'navigable_type' => Article::class, 'navigable_id' => $middle->id, 'position' => 0]);
    NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'parent_id' => $middleNode->id, 'navigable_type' => Article::class, 'navigable_id' => $deep->id, 'position' => 0]);
    $rootNode->update(['parent_id' => $middleNode->id]);
    $truncated = DB::table('navigation_nodes')->whereIn('id', [$rootNode->id, $middleNode->id])->get(['id', 'parent_id', 'navigable_type', 'navigable_id'])->all();
    $database = DB::getFacadeRoot();
    $mock = Mockery::mock($database)->makePartial();
    $mock->shouldReceive('select')->once()->andReturn($truncated);
    DB::swap($mock);

    try {
        $this->actingAs($user)->getJson(route('global-search.index', ['q' => 'Gesucht', 'parent_id' => $root->id]))
            ->assertOk()->assertJsonFragment(['article_id' => $deep->id]);
    } finally {
        DB::swap($database);
    }
});

test('title and date filters and previews use indexed text and document edits', function () {
    config()->set('services.semantic_search.token', '');
    $user = User::factory()->create();
    $workspace = $user->workspaces()->firstOrFail();
    $title = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Gnade im Titel', 'icon' => '📖', 'icon_type' => 'emoji', 'cover_image_path' => 'covers/test.jpg']);
    $title->document()->create(['content' => [['id' => 'p1', 'type' => 'p', 'children' => [['text' => str_repeat('ä', 900)]]]]]);
    $body = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Anderes Thema']);
    $body->document()->create(['content' => [['id' => 'p2', 'type' => 'p', 'children' => [['text' => 'Gnade im Inhalt']]]]]);
    $title->forceFill(['created_at' => '2025-01-01 10:00:00', 'updated_at' => '2025-01-02 10:00:00'])->save();
    $title->document()->update(['updated_at' => '2025-02-01 23:30:00']);
    $body->forceFill(['created_at' => '2025-01-01 10:00:00', 'updated_at' => '2025-01-02 10:00:00'])->save();
    $body->document()->update(['updated_at' => '2025-01-02 10:00:00']);

    $response = $this->actingAs($user)->getJson(route('global-search.index', ['q' => 'Gnade', 'title_only' => 1, 'date_field' => 'edited', 'date_from' => '2025-02-02', 'date_to' => '2025-02-02', 'timezone' => 'Europe/Vienna']))->assertOk();
    $response->assertJsonCount(1, 'data')->assertJsonPath('data.0.article_id', $title->id)
        ->assertJsonPath('data.0.icon', '📖')->assertJsonPath('data.0.preview', str_repeat('ä', 800));
    expect($response->json('data.0.cover_url'))->toContain('size=thumb');
    $this->getJson(route('global-search.index', ['q' => 'Gnade', 'date_field' => 'created', 'date_from' => '2025-02-01']))->assertOk()->assertJsonCount(0, 'data');
    $this->getJson(route('global-search.index', ['q' => 'Gnade', 'date_field' => 'edited', 'date_to' => '2025-01-03']))->assertOk()
        ->assertJsonFragment(['article_id' => $body->id])->assertJsonMissing(['article_id' => $title->id]);
    $this->getJson(route('global-search.index', ['q' => 'Gnade', 'title_only' => 1]))->assertOk()
        ->assertJsonFragment(['article_id' => $title->id])->assertJsonMissing(['article_id' => $body->id]);
});

test('search previews retrieve at most 800 characters per document from the database', function () {
    config()->set('services.semantic_search.token', '');
    $user = User::factory()->create();
    $workspace = $user->workspaces()->firstOrFail();
    $long = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Vorschau lang']);
    $long->document()->create(['content' => [['type' => 'p', 'children' => [['text' => str_repeat('ä', 30000)]]]]]);
    $multiple = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Vorschau mehrere']);
    $multiple->document()->create(['content' => [
        ['type' => 'p', 'children' => [['text' => str_repeat('α', 500)]]],
        ['type' => 'p', 'children' => [['text' => str_repeat('界', 400)]]],
        ['type' => 'p', 'children' => [['text' => 'Dieser Abschnitt ist zu weit hinten.']]],
    ]]);

    $previewQuery = null;
    DB::listen(function (QueryExecuted $query) use (&$previewQuery): void {
        if (str_contains($query->sql, 'preceding_length')) {
            $previewQuery = ['sql' => $query->sql, 'bindings' => $query->bindings];
        }
    });
    $response = $this->actingAs($user)->getJson(route('global-search.index', ['q' => 'Vorschau', 'title_only' => 1]))->assertOk();

    $byId = collect($response->json('data'))->keyBy('article_id');
    expect($byId[$long->id]['preview'])->toBe(str_repeat('ä', 800))
        ->and($byId[$multiple->id]['preview'])->toBe(str_repeat('α', 500).' '.str_repeat('界', 299));
    expect($previewQuery)->not->toBeNull();
    $rows = collect(DB::select($previewQuery['sql'], $previewQuery['bindings']))->groupBy('article_id');
    expect(mb_strlen($rows[$long->id]->pluck('plain_text')->implode(' ')))->toBe(800)
        ->and(mb_strlen($rows[$multiple->id]->pluck('plain_text')->implode(' ')))->toBe(800)
        ->and($rows[$multiple->id])->toHaveCount(2);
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
    $article->document()->create(['content' => [['id' => 'old-block', 'type' => 'bible_reference', 'book' => 'johannes', 'chapter' => 3, 'start' => 16, 'end' => 16, 'label' => 'Johannes 3,16', 'translation' => 'sch_esword', 'children' => [['text' => '']]]]]);

    $migration = require database_path('migrations/2026_12_10_155946_create_article_bible_references_table.php');
    $migration->down();
    $migration->up();

    $this->assertDatabaseHas('article_bible_references', ['article_id' => $article->id, 'block_id' => 'old-block', 'book' => 'johannes', 'verse_start' => 16]);
});

test('bible references remain searchable in every display mode', function () {
    $user = User::factory()->create();
    $workspace = $user->workspaces()->firstOrFail();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Bibelstellen']);
    $children = [];
    foreach (['none', 'popup', 'inline'] as $index => $display) {
        $children[] = ['type' => 'bible_reference', 'display' => $display, 'book' => 'johannes', 'chapter' => 3, 'start' => $index + 1, 'end' => $index + 1, 'label' => 'Johannes 3,'.($index + 1), 'translation' => 'sch_esword', 'children' => [['text' => '']]];
        $children[] = ['text' => ' '];
    }
    $article->document()->create(['content' => [['id' => 'paragraph', 'type' => 'p', 'children' => $children]]]);

    foreach ([1, 2, 3] as $verse) {
        $this->assertDatabaseHas('article_bible_references', ['article_id' => $article->id, 'block_id' => 'paragraph', 'book' => 'johannes', 'verse_start' => $verse, 'verse_end' => $verse]);
    }
});
