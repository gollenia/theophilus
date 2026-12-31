<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

test('article partial visits load the requested document without querying the navigation tree', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Ziel']);
    $article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Inhalt']]]]]);
    $version = app(HandleInertiaRequests::class)->version(Request::create('/'));

    DB::enableQueryLog();
    DB::flushQueryLog();
    $this->actingAs($viewer)->withHeaders([
        'X-Inertia' => 'true',
        'X-Inertia-Version' => $version ?? '',
        'X-Inertia-Partial-Component' => 'articles/show',
        'X-Inertia-Partial-Data' => 'article,document,propertyInspector,canEditDocument,canEditCoverImage,workspace,workspaces',
    ])->get(route('articles.show', [$workspace, $article]))
        ->assertOk()->assertJsonPath('props.article.id', $article->id)
        ->assertJsonPath('props.document.content.0.children.0.text', 'Inhalt')
        ->assertJsonMissingPath('props.articles');

    expect(collect(DB::getQueryLog())->pluck('query')->contains(fn (string $query) => str_contains($query, 'navigation_nodes')))->toBeFalse();
    DB::disableQueryLog();

    $this->withHeaders([
        'X-Inertia' => 'true',
        'X-Inertia-Version' => $version ?? '',
        'X-Inertia-Partial-Component' => 'articles/show',
        'X-Inertia-Partial-Data' => 'articles',
    ])->get(route('articles.show', [$workspace, $article]))->assertOk()->assertJsonPath('props.articles', []);
});

test('print view requires document access and contains the saved document', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $viewer = User::factory()->create();
    $stranger = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Druckansicht']);
    $content = [['type' => 'p', 'children' => [['text' => 'Gespeicherter Inhalt']]]];
    $article->document()->create(['content' => $content]);
    $route = route('articles.print', [$workspace, $article]);

    $this->get($route)->assertRedirect();
    $this->actingAs($stranger)->get($route)->assertForbidden();
    $this->actingAs($viewer)->get($route)->assertOk()->assertInertia(fn ($page) => $page
        ->component('articles/print')->where('article.title', 'Druckansicht')->where('content', $content));
    $other = Workspace::factory()->create(['name' => 'Andere', 'slug' => 'andere']);
    $this->get(route('articles.print', [$other, $article]))->assertNotFound();
});

test('preserves an interactive block when an editor saves a document', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Interaktiv', 'slug' => 'interaktiv']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Test']);
    $article->document()->create(['content' => [], 'content_version' => 1]);
    $content = [['id' => 'interactive', 'type' => 'interactive', 'schemaVersion' => 1, 'spec' => ['root' => 'root', 'state' => ['value' => 5], 'elements' => ['root' => ['type' => 'Stack', 'props' => [], 'children' => ['slider', 'result']]]], 'children' => [['text' => '']]]];

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $article]), ['content' => $content, 'content_version' => 1])->assertOk();
    expect($article->document->fresh()->content)->toBe($content);
});

test('preserves music block source when an editor saves a document', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Musik', 'slug' => 'musik']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Lied', 'created_by' => $editor->id, 'updated_by' => $editor->id]);
    $article->document()->create(['content' => [], 'content_version' => 1]);
    $content = [['id' => 'song', 'type' => 'music', 'chordpro' => "{title: Lied}\n[C]Hallo", 'children' => [['text' => '']]]];

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $article]), ['content' => $content, 'content_version' => 1])->assertOk();
    expect($article->document->fresh()->content)->toBe($content);
});

test('stores quote authors with the document', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Zitate', 'slug' => 'zitate']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Zitat']);
    $article->document()->create(['content' => [], 'content_version' => 1]);
    $content = [['id' => 'quote', 'type' => 'blockquote', 'author' => 'Dorothee Sölle', 'children' => [
        ['type' => 'p', 'children' => [['text' => 'Ein Zitat']]],
    ]]];

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $article]), [
        'content' => $content, 'content_version' => 1,
    ])->assertOk();
    expect($article->document->fresh()->content)->toBe($content);
    $this->get(route('articles.show', [$workspace, $article]))->assertOk()->assertInertia(fn ($page) => $page
        ->where('document.content.0.author', 'Dorothee Sölle'));
});

test('preserves block markers when saving and preparing the print view', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Marker', 'slug' => 'marker']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Notiz', 'created_by' => $editor->id, 'updated_by' => $editor->id]);
    $article->document()->create(['content' => [], 'content_version' => 1]);
    $content = [
        ['id' => 'first', 'type' => 'p', 'blockMarker' => ['type' => 'lucide', 'icon' => 'Bookmark', 'color' => 'blue'], 'children' => [['text' => 'Erster Block']]],
        ['id' => 'second', 'type' => 'h2', 'blockMarker' => ['type' => 'emoji', 'icon' => '📌'], 'children' => [['text' => 'Zweiter Block']]],
    ];

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $article]), ['content' => $content, 'content_version' => 1])->assertOk();
    $this->postJson(route('articles.annotations.store', [$workspace, $article]), ['block_id' => 'first', 'body' => 'Randnotiz', 'annotation_color' => 'yellow'])->assertCreated();
    expect($article->document->fresh()->content)->toBe($content);
    $this->getJson(route('articles.annotations.index', [$workspace, $article]))->assertOk()->assertJsonFragment(['block_id' => 'first', 'body' => 'Randnotiz']);
    $this->get(route('articles.print', [$workspace, $article]))->assertOk()
        ->assertInertia(fn ($page) => $page->where('content', $content));
});

test('stores the header layout independently of document width and content', function (bool $collectionEntry) {
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $collection = $collectionEntry ? $workspace->collections()->create(['name' => 'Sammlung']) : null;
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection?->id, 'title' => 'Notiz']);
    $content = [['type' => 'p', 'children' => [['text' => 'Inhalt']]]];
    $article->document()->create(['content' => $content, 'content_version' => 3, 'full_width' => true]);

    $this->actingAs($editor)->patchJson(route('articles.layout.update', [$workspace, $article]), ['header_layout' => 'cover'])
        ->assertOk()->assertJsonPath('header_layout', 'cover')->assertJsonPath('full_width', true)->assertJsonPath('cover_original_size', false);
    $this->patchJson(route('articles.layout.update', [$workspace, $article]), ['cover_original_size' => true])
        ->assertOk()->assertJsonPath('cover_original_size', true);
    expect($article->document->fresh()->content)->toBe($content)->and($article->document->fresh()->content_version)->toBe(3);
    $this->actingAs($viewer)->get(route('articles.show', [$workspace, $article]))->assertOk()
        ->assertInertia(fn ($page) => $page->where('document.header_layout', 'cover')->where('document.cover_original_size', true)->where('document.full_width', true));
    $this->patchJson(route('articles.layout.update', [$workspace, $article]), ['header_layout' => 'standard'])->assertForbidden();
    $this->actingAs($editor)->patchJson(route('articles.layout.update', [$workspace, $article]), ['header_layout' => 'invalid'])->assertUnprocessable();
    $this->patchJson(route('articles.layout.update', [$workspace, $article]), ['header_layout' => 'standard'])->assertOk()->assertJsonPath('header_layout', 'standard')->assertJsonPath('cover_original_size', true);
    $this->patchJson(route('articles.layout.update', [$workspace, $article]), ['cover_original_size' => false])->assertOk()->assertJsonPath('cover_original_size', false);
})->with([false, true]);

test('stores the document width independently of content and shows it to viewers', function () {
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Notiz']);
    $content = [['type' => 'p', 'children' => [['text' => 'Inhalt']]]];
    $article->document()->create(['content' => $content, 'content_version' => 3]);

    $this->actingAs($editor)->patchJson(route('articles.layout.update', [$workspace, $article]), ['full_width' => true])->assertOk()->assertJsonPath('full_width', true);
    expect($article->document->fresh()->content)->toBe($content)->and($article->document->fresh()->content_version)->toBe(3);
    $this->actingAs($viewer)->get(route('articles.show', [$workspace, $article]))->assertOk()->assertInertia(fn ($page) => $page->where('document.full_width', true));
    $this->patchJson(route('articles.layout.update', [$workspace, $article]), ['full_width' => false])->assertForbidden();
    $this->actingAs($editor)->patchJson(route('articles.layout.update', [$workspace, $article]), ['full_width' => 'ungültig'])->assertUnprocessable();
    $this->patchJson(route('articles.layout.update', [$workspace, $article]), ['full_width' => false])->assertOk()->assertJsonPath('full_width', false);
});

test('layout settings create a missing document without changing its initial content version', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Notiz']);

    $this->actingAs($editor)->patchJson(route('articles.layout.update', [$workspace, $article]), ['full_width' => true])->assertOk();
    expect($article->document->content)->toBe([])->and($article->document->content_version)->toBe(1);
    $this->patchJson(route('articles.update', [$workspace, $article]), ['content' => [], 'content_version' => 1])->assertOk()->assertJsonPath('content_version', 2);
});

test('stores a document update with an incremented version for an editor', function () {
    $this->travelTo('2026-01-02 12:00:00');
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Notiz', 'created_by' => $editor->id, 'updated_by' => $editor->id]);
    $article->document()->create(['content' => []]);

    $this->actingAs($editor)
        ->patchJson(route('articles.update', [$workspace, $article]), ['content' => [['type' => 'p', 'children' => [['text' => 'Hallo']]]], 'content_version' => 1])
        ->assertOk()
        ->assertJsonPath('content_version', 2)
        ->assertJsonPath('updated_at', '2026-01-02T12:00:00.000000Z');

    expect($article->document->fresh()->content)->toBe([['type' => 'p', 'children' => [['text' => 'Hallo']]]]);
});

test('preserves an excalidraw drawing and its embedded image when saving a document', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Zeichnungen', 'slug' => 'zeichnungen']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Skizze']);
    $article->document()->create(['content' => []]);
    $content = [[
        'id' => 'drawing',
        'type' => 'excalidraw',
        'children' => [['text' => '']],
        'data' => [
            'elements' => [['id' => 'image', 'type' => 'image', 'fileId' => 'file-1']],
            'state' => ['viewBackgroundColor' => '#ffffff'],
            'files' => ['file-1' => ['id' => 'file-1', 'mimeType' => 'image/png', 'dataURL' => 'data:image/png;base64,AA==', 'created' => 1]],
        ],
    ]];

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $article]), [
        'content' => $content,
        'content_version' => 1,
    ])->assertOk()->assertJsonPath('content_version', 2);

    expect($article->document->fresh()->content)->toBe($content);
});

test('rejects stale document updates without overwriting saved content', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Notiz', 'created_by' => $editor->id, 'updated_by' => $editor->id]);
    $content = [['type' => 'p', 'children' => [['text' => 'Gespeichert']]]];
    $article->document()->create(['content' => $content, 'content_version' => 2]);

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $article]), ['content' => [], 'content_version' => 1])
        ->assertStatus(409)->assertJsonPath('document.content_version', 2);

    expect($article->document->fresh()->content)->toBe($content);
});

test('exposes the document and edit permission to workspace viewers', function () {
    $viewer = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Notiz', 'created_by' => $viewer->id, 'updated_by' => $viewer->id]);
    $article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Hallo']]]]]);

    $this->actingAs($viewer)->get(route('articles.show', [$workspace, $article]))->assertOk()
        ->assertInertia(fn ($page) => $page->where('canEditDocument', false)->where('document.content.0.children.0.text', 'Hallo'));
    $this->patchJson(route('articles.update', [$workspace, $article]), ['content' => [], 'content_version' => 1])->assertForbidden();
});

test('loads and saves a collection entry document', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Sammlung']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $article->document()->create(['content' => []]);
    $content = [['type' => 'h1', 'children' => [['text' => 'Eintragstext']]]];

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $article]), ['content' => $content, 'content_version' => 1])->assertOk();
    $this->get(route('articles.show', [$workspace, $article]))->assertOk()
        ->assertInertia(fn ($page) => $page->where('canEditDocument', true)->where('document.content.0.children.0.text', 'Eintragstext')->where('propertyInspector.canEdit', true));
});

test('preserves empty text and spaces in document nodes', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Notiz']);
    $article->document()->create(['content' => []]);
    $content = [['type' => 'p', 'children' => [['text' => 'Vorher '], ['type' => 'a', 'url' => '/test', 'children' => [['text' => 'Link']]], ['text' => ' danach'], ['text' => '']]]];

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $article]), ['content' => $content, 'content_version' => 1])->assertOk();

    expect($article->document->fresh()->content)->toBe($content);
});

test('loads legacy null text nodes as empty strings without changing stored content', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Notiz']);
    $content = [['type' => 'p', 'children' => [['text' => null, 'bold' => true], ['text' => ' Inhalt ']]]];
    $article->document()->create(['content' => $content]);

    $this->actingAs($editor)->get(route('articles.show', [$workspace, $article]))->assertOk()
        ->assertInertia(fn ($page) => $page->where('document.content.0.children.0.text', '')->where('document.content.0.children.0.bold', true)->where('document.content.0.children.1.text', ' Inhalt '));

    expect($article->document->fresh()->content)->toBe($content);
});

test('normalizes null text nodes when saving nested document content', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Notiz']);
    $article->document()->create(['content' => [], 'content_version' => 1]);
    $content = [['type' => 'p', 'children' => [['text' => null, 'bold' => true]]]];

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $article]), ['content' => $content, 'content_version' => 1])
        ->assertOk()->assertJsonPath('content_version', 2);

    expect($article->document()->firstOrFail()->content)->toBe([['type' => 'p', 'children' => [['text' => '', 'bold' => true]]]]);
});

test('saves and reloads text color in a document', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Notiz']);
    $article->document()->create(['content' => []]);
    $content = [['type' => 'p', 'children' => [['text' => 'Normal '], ['text' => 'Rot', 'color' => '#dc2626', 'bold' => true], ['text' => ' Sky', 'color' => 'var(--editor-text-sky)']]]];

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $article]), ['content' => $content, 'content_version' => 1])->assertOk();

    expect($article->document->fresh()->content)->toBe($content);
    $this->get(route('articles.show', [$workspace, $article]))->assertOk()
        ->assertInertia(fn ($page) => $page->where('document.content.0.children.1.color', '#dc2626')->where('document.content.0.children.1.bold', true)->where('document.content.0.children.2.color', 'var(--editor-text-sky)'));
});

test('preserves a colored text marker alongside text formatting', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Notiz']);
    $article->document()->create(['content' => []]);
    $content = [['type' => 'p', 'children' => [['text' => 'Markiert', 'markerColor' => 'amber', 'bold' => true]]]];

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $article]), ['content' => $content, 'content_version' => 1])->assertOk();
    expect($article->document->fresh()->content)->toBe($content);
    $this->get(route('articles.show', [$workspace, $article]))->assertOk()
        ->assertInertia(fn ($page) => $page->where('document.content.0.children.0.markerColor', 'amber')->where('document.content.0.children.0.bold', true));
});

test('creates a missing document when saving an existing article', function () {
    $this->travelTo('2026-01-02 12:00:00');
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Notiz']);
    $content = [['type' => 'p', 'children' => [['text' => 'Erster Inhalt']]]];

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $article]), ['content' => $content, 'content_version' => 1])
        ->assertOk()->assertJsonPath('content_version', 2)->assertJsonPath('updated_at', '2026-01-02T12:00:00.000000Z');

    expect($article->document()->firstOrFail()->content)->toBe($content);
    $this->patchJson(route('articles.update', [$workspace, $article]), ['content' => [], 'content_version' => 1])
        ->assertStatus(409);
    expect($article->document()->firstOrFail()->content)->toBe($content);
});

test('does not create a missing document for an unexpected version', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'IT', 'slug' => 'it']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Notiz']);

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $article]), ['content' => [], 'content_version' => 2])
        ->assertStatus(409);

    expect($article->document()->exists())->toBeFalse();
});

test('saves the document font for editors and exposes it in document and print views', function () {
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Schrift', 'slug' => 'schrift']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Schriftprobe']);
    $content = [['type' => 'p', 'children' => [['text' => 'Inhalt']]]];
    $article->document()->create(['content' => $content, 'content_version' => 3, 'full_width' => true]);
    $url = route('articles.layout.update', [$workspace, $article]);

    foreach (['serif', 'mono', 'normal'] as $font) {
        $this->actingAs($editor)->patchJson($url, ['font_family' => $font])
            ->assertOk()->assertJsonPath('font_family', $font)->assertJsonPath('full_width', true);
    }
    $this->patchJson($url, ['font_family' => 'serif'])->assertOk();
    $this->actingAs($viewer)->get(route('articles.show', [$workspace, $article]))->assertOk()
        ->assertInertia(fn ($page) => $page->where('document.font_family', 'serif'));
    $this->get(route('articles.print', [$workspace, $article]))->assertOk()
        ->assertInertia(fn ($page) => $page->where('fontFamily', 'serif'));
    $this->patchJson($url, ['font_family' => 'mono'])->assertForbidden();
    $this->actingAs($editor)->patchJson($url, ['font_family' => 'unknown'])->assertUnprocessable()
        ->assertJsonValidationErrors('font_family');
    expect($article->document->fresh()->font_family)->toBe('serif')
        ->and($article->document->fresh()->content)->toBe($content)
        ->and($article->document->fresh()->content_version)->toBe(3);
});

test('document synchronization returns only newer content and never registers a visit', function () {
    $workspace = Workspace::factory()->create(['name' => 'Team', 'slug' => 'team']);
    $reader = User::factory()->create();
    $workspace->members()->attach($reader, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Test']);
    $article->document()->create(['content_version' => 3, 'content' => [['type' => 'p', 'children' => [['text' => 'Text']]]]]);
    $url = route('articles.changes', [$workspace, $article]);
    $this->actingAs($reader)->getJson($url.'?version=3')->assertOk()->assertExactJson(['document' => null]);
    $this->getJson($url.'?version=2')->assertOk()->assertJsonCount(1)->assertJsonCount(3, 'document')
        ->assertJsonPath('document.content_version', 3)->assertJsonPath('document.content.0.children.0.text', 'Text');
    $this->getJson($url.'?version=-1')->assertUnprocessable();
    $this->assertDatabaseCount('article_visits', 0);
    $this->actingAs(User::factory()->create())->getJson($url.'?version=2')->assertForbidden();
});
