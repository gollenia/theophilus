<?php

use App\Events\CollectionUpdated;
use App\Events\DocumentUpdated;
use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\Event;

test('broadcasts the new document version only after a successful update', function () {
    Event::fake([DocumentUpdated::class]);
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Dokument']);
    $article->document()->create(['content' => [], 'content_version' => 1]);
    $content = [['type' => 'p', 'children' => [['text' => 'Neu']]]];

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $article]), ['content' => $content, 'content_version' => 1])->assertOk();
    Event::assertDispatched(DocumentUpdated::class, fn (DocumentUpdated $event) => $event->articleId === $article->id && $event->version === 2);

    Event::fake([DocumentUpdated::class]);
    $this->patchJson(route('articles.update', [$workspace, $article]), ['content' => $content, 'content_version' => 1])->assertConflict();
    Event::assertNotDispatched(DocumentUpdated::class);
});

test('rejects stale cell changes without overwriting the newer value', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Collection']);
    $property = $collection->properties()->create(['name' => 'Text', 'key' => 'text', 'type' => 'text']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $url = route('collections.cells.update', [$workspace, $collection, $article, $property]);

    $this->actingAs($editor)->putJson($url, ['value' => 'Erster Wert', 'revision' => 0])->assertOk()->assertJsonPath('revision', 1);
    $this->putJson($url, ['value' => 'Veraltet', 'revision' => 0])->assertConflict();
    $this->assertDatabaseHas('property_values', ['article_id' => $article->id, 'property_id' => $property->id, 'value_text' => 'Erster Wert', 'revision' => 1]);
    $this->putJson($url, ['value' => 'Aktualisiert', 'revision' => 1])->assertOk()->assertJsonPath('revision', 2);
    $this->putJson($url, ['value' => 'Ohne Version'])->assertUnprocessable()->assertJsonValidationErrors('revision');
});

test('private document and collection channels require access', function () {
    config(['broadcasting.default' => 'reverb', 'broadcasting.connections.reverb.key' => 'test-key', 'broadcasting.connections.reverb.secret' => 'test-secret', 'broadcasting.connections.reverb.app_id' => 'test-id']);
    app('config')->set('broadcasting.connections.reverb.options.host', 'localhost');
    require base_path('routes/channels.php');
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $member = User::factory()->create();
    $stranger = User::factory()->create();
    $workspace->members()->attach($member, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Dokument']);
    $collection = $workspace->collections()->create(['name' => 'Collection']);

    foreach (["private-documents.$article->id", "private-collections.$collection->id"] as $channel) {
        $payload = ['socket_id' => '123.456', 'channel_name' => $channel];
        $this->actingAs($member)->postJson('/broadcasting/auth', $payload)->assertOk();
        $this->actingAs($stranger)->postJson('/broadcasting/auth', $payload)->assertForbidden();
    }
});

test('broadcasts collection changes only for successful writes', function () {
    Event::fake([CollectionUpdated::class]);
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $collection = $workspace->collections()->create(['name' => 'Collection']);
    $property = $collection->properties()->create(['name' => 'Text', 'key' => 'text', 'type' => 'text']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $url = route('collections.cells.update', [$workspace, $collection, $article, $property]);

    $this->actingAs($editor)->putJson($url, ['value' => 'Neu', 'revision' => 0])->assertOk();
    Event::assertDispatched(CollectionUpdated::class, fn (CollectionUpdated $event) => $event->collectionId === $collection->id);
    Event::fake([CollectionUpdated::class]);
    $this->actingAs($viewer)->putJson($url, ['value' => 'Nein', 'revision' => 1])->assertForbidden();
    Event::assertNotDispatched(CollectionUpdated::class);
});

test('board moves reject a stale revision after a cell update', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Collection']);
    $property = $collection->properties()->create(['name' => 'Status', 'key' => 'status', 'type' => 'select']);
    $option = $property->options()->create(['label' => 'Offen', 'value' => 'open']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Board', 'presentation_type' => 'board', 'settings' => ['property_id' => $property->id]]);
    $this->actingAs($editor)->putJson(route('collections.cells.update', [$workspace, $collection, $article, $property]), ['revision' => 0, 'option_id' => $option->id])->assertOk();
    $this->putJson(route('collections.board.move', [$workspace, $collection]), ['revision' => 0, 'property_id' => $property->id, 'article_id' => $article->id, 'option_id' => null, 'order' => [$article->id]])->assertConflict();
    expect($article->propertyValues()->sole()->options()->sole()->id)->toBe($option->id);
});
