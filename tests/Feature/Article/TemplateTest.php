<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Storage;

test('copies a document to a template and creates an independent page', function () {
    Storage::fake('local');
    $workspace = Workspace::factory()->create(['name' => 'Templates', 'slug' => 'templates']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'editor']);
    $source = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Original']);
    $cover = UploadedFile::fake()->image('cover.png')->store('article-cover-images', 'local');
    $source->forceFill(['cover_image_path' => $cover, 'cover_focus_x' => 28, 'cover_focus_y' => 77])->save();
    $source->document()->create(['content' => [['id' => 'original-id', 'type' => 'p', 'children' => [['text' => 'Inhalt']]]], 'full_width' => true, 'font_family' => 'serif']);

    $this->actingAs($user)->post(route('templates.store', $workspace), ['source_id' => $source->id])->assertRedirect();
    $template = $workspace->articles()->where('is_template', true)->firstOrFail();
    expect($template->document->full_width)->toBeTrue()
        ->and($template->document->font_family)->toBe('serif')
        ->and($template->document->content[0]['children'][0]['text'])->toBe('Inhalt')
        ->and($template->document->content[0]['id'])->not->toBe('original-id');

    $this->post(route('articles.store', $workspace), ['title' => 'Neu', 'template_id' => $template->id])->assertRedirect();
    $page = $workspace->articles()->where('title', 'Neu')->firstOrFail();
    expect($page->document->content[0]['children'][0]['text'])->toBe('Inhalt')
        ->and($page->document->font_family)->toBe('serif')
        ->and($page->document->content[0]['id'])->not->toBe($template->document->content[0]['id'])
        ->and($page->navigationNode)->not->toBeNull()
        ->and($page->cover_focus_x)->toBe(28)->and($page->cover_focus_y)->toBe(77);
});

test('rejects templates from another workspace and blocks viewers', function () {
    $workspace = Workspace::factory()->create(['name' => 'One', 'slug' => 'one']);
    $other = Workspace::factory()->create(['name' => 'Two', 'slug' => 'two']);
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $foreign = Article::factory()->create(['workspace_id' => $other->id, 'title' => 'Fremd', 'is_template' => true]);

    $this->actingAs($editor)->post(route('articles.store', $workspace), ['title' => 'Test', 'template_id' => $foreign->id])->assertNotFound();
    $this->actingAs($viewer)->post(route('templates.store', $workspace))->assertForbidden();
});

test('creates a collection entry from a template and preserves its map position', function () {
    $workspace = Workspace::factory()->create(['name' => 'Templates', 'slug' => 'templates']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Orte']);
    $property = $collection->properties()->create(['name' => 'Ort', 'key' => 'ort', 'type' => 'location']);
    $template = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Vorlage', 'is_template' => true]);
    $template->document()->create(['content' => [['id' => 'block', 'type' => 'p', 'children' => [['text' => 'Text']]]]]);

    $this->actingAs($user)->postJson(route('collections.entries.store', [$workspace, $collection]), [
        'template_id' => $template->id,
        'location' => ['property_id' => $property->id, 'latitude' => 48.2, 'longitude' => 16.3],
    ])->assertCreated();
    $entry = $collection->articles()->sole();
    expect($entry->title)->toBe('')->and($entry->document->content[0]['children'][0]['text'])->toBe('Text');
    $this->assertDatabaseHas('property_values', ['article_id' => $entry->id, 'property_id' => $property->id, 'latitude' => 48.2, 'longitude' => 16.3]);
});

test('a collection default applies only to new entries and supports explicit overrides', function () {
    $workspace = Workspace::factory()->create(['name' => 'Templates', 'slug' => 'templates']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Sammlung']);
    $existing = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Alt']);
    $existing->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Vorhanden']]]]]);
    $template = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Vorlage', 'is_template' => true]);
    $template->document()->create(['content' => [['id' => 'vorlage', 'type' => 'p', 'children' => [['text' => 'Vorlagentext']]]]]);
    $alternative = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Alternative', 'is_template' => true]);
    $alternative->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Anders']]]]]);
    $location = $collection->properties()->create(['name' => 'Ort', 'key' => 'ort', 'type' => 'location']);

    $this->actingAs($user)->put(route('collections.update', [$workspace, $collection]), ['default_template_id' => $template->id])->assertRedirect();
    $defaultId = $this->postJson(route('collections.entries.store', [$workspace, $collection]), [])->assertCreated()->json('id');
    $alternativeId = $this->postJson(route('collections.entries.store', [$workspace, $collection]), ['template_id' => $alternative->id])->assertCreated()->json('id');
    $emptyId = $this->postJson(route('collections.entries.store', [$workspace, $collection]), ['template_id' => null])->assertCreated()->json('id');
    $this->postJson(route('collections.entries.store', [$workspace, $collection]), [
        'title' => 'Karte', 'location' => ['property_id' => $location->id, 'latitude' => 48.2, 'longitude' => 16.3],
    ])->assertCreated();

    $entry = $collection->articles()->findOrFail($defaultId);
    $alternativeEntry = $collection->articles()->findOrFail($alternativeId);
    $emptyEntry = $collection->articles()->findOrFail($emptyId);
    expect($entry->title)->toBe('')
        ->and($entry->document->content[0]['children'][0]['text'])->toBe('Vorlagentext')
        ->and($entry->document->content[0]['id'])->not->toBe('vorlage')
        ->and($existing->fresh()->document->content[0]['children'][0]['text'])->toBe('Vorhanden')
        ->and($alternativeEntry->title)->toBe('')
        ->and($alternativeEntry->document->content[0]['children'][0]['text'])->toBe('Anders')
        ->and($emptyEntry->title)->toBe('')
        ->and($emptyEntry->document->content)->toBe([])
        ->and($collection->articles()->where('title', 'Karte')->sole()->document->content[0]['children'][0]['text'])->toBe('Vorlagentext');
    $this->assertDatabaseHas('property_values', ['article_id' => $collection->articles()->where('title', 'Karte')->sole()->id, 'property_id' => $location->id, 'latitude' => 48.2, 'longitude' => 16.3]);

    $this->put(route('collections.update', [$workspace, $collection]), ['default_template_id' => null])->assertRedirect();
    expect($collection->fresh()->default_template_id)->toBeNull();
});

test('collection defaults reject unavailable templates and changes by viewers', function () {
    $workspace = Workspace::factory()->create(['name' => 'Templates', 'slug' => 'templates']);
    $other = Workspace::factory()->create(['name' => 'Other', 'slug' => 'other']);
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $collection = $workspace->collections()->create(['name' => 'Sammlung']);
    $template = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Vorlage', 'is_template' => true]);
    $foreign = Article::factory()->create(['workspace_id' => $other->id, 'title' => 'Fremd', 'is_template' => true]);
    $normal = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Dokument']);

    $url = route('collections.update', [$workspace, $collection]);
    $this->actingAs($editor)->putJson($url, ['default_template_id' => $foreign->id])->assertUnprocessable()->assertJsonValidationErrors('default_template_id');
    $this->putJson($url, ['default_template_id' => $normal->id])->assertUnprocessable()->assertJsonValidationErrors('default_template_id');
    $this->actingAs($viewer)->putJson($url, ['default_template_id' => $template->id])->assertForbidden();
    $this->actingAs($editor)->put($url, ['default_template_id' => $template->id])->assertRedirect();
    $template->delete();
    expect($collection->fresh()->default_template_id)->toBeNull();
    $this->putJson($url, ['default_template_id' => $template->id])->assertUnprocessable()->assertJsonValidationErrors('default_template_id');
});

test('excludes templates from workspace search and document tree', function () {
    $workspace = Workspace::factory()->create(['name' => 'Templates', 'slug' => 'templates']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'editor']);
    $template = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'GeheimesSuchwort', 'is_template' => true]);
    $template->document()->create(['content' => [['id' => 'block', 'type' => 'p', 'children' => [['text' => 'GeheimesSuchwort']]]]]);

    $this->actingAs($user)->getJson(route('articles.search', $workspace).'?q=GeheimesSuchwort')->assertOk()->assertJsonMissing(['article_id' => $template->id]);
    expect($workspace->navigationTree())->toBeEmpty();
});

test('creates a nested template and moves children to root when its parent is deleted', function () {
    $workspace = Workspace::factory()->create(['name' => 'Templates', 'slug' => 'templates']);
    $owner = User::factory()->create();
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $parent = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Oben', 'is_template' => true]);

    $this->actingAs($owner)->post(route('templates.store', $workspace), ['parent_id' => $parent->id])->assertRedirect();
    $child = $workspace->articles()->where('template_parent_id', $parent->id)->sole();
    expect((bool) $child->is_template)->toBeTrue();

    $this->delete(route('articles.destroy', [$workspace, $parent]))->assertRedirect(route('templates.index', $workspace));
    expect($child->fresh()->template_parent_id)->toBeNull();
});

test('rejects a parent that is not a template in the current workspace', function () {
    $workspace = Workspace::factory()->create(['name' => 'Templates', 'slug' => 'templates']);
    $other = Workspace::factory()->create(['name' => 'Other', 'slug' => 'other']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $foreign = Article::factory()->create(['workspace_id' => $other->id, 'title' => 'Foreign', 'is_template' => true]);
    $normal = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Normal']);

    $this->actingAs($editor)->post(route('templates.store', $workspace), ['parent_id' => $foreign->id])->assertNotFound();
    $this->post(route('templates.store', $workspace), ['parent_id' => $normal->id])->assertNotFound();
    expect($workspace->articles()->where('is_template', true)->count())->toBe(0);
});

test('loads an independent template copy without changing the existing document', function () {
    $workspace = Workspace::factory()->create(['name' => 'Templates', 'slug' => 'templates']);
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Seite']);
    $article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Vorher']]]]]);
    $template = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Vorlage', 'is_template' => true]);
    $template->document()->create(['content' => [['id' => 'template-block', 'type' => 'p', 'children' => [['text' => 'Vorlage']]]]]);
    $url = route('articles.template-content', [$workspace, $article, $template]);
    $response = $this->actingAs($editor)->getJson($url)->assertOk()->assertJsonPath('content.0.children.0.text', 'Vorlage');
    expect($response->json('content.0.id'))->not->toBe('template-block')
        ->and($article->fresh()->document->content[0]['children'][0]['text'])->toBe('Vorher');
    $this->actingAs($viewer)->getJson($url)->assertForbidden();
    $this->actingAs($editor)->getJson(route('articles.template-content', [$workspace, $article, $article]))->assertNotFound();
    $other = Workspace::factory()->create(['name' => 'Other', 'slug' => 'other']);
    $foreign = Article::factory()->create(['workspace_id' => $other->id, 'title' => 'Fremd', 'is_template' => true]);
    $this->getJson(route('articles.template-content', [$workspace, $article, $foreign]))->assertNotFound();
});

test('creates and saves documents without a title', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'untitled']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'editor']);
    $this->actingAs($user)->post(route('articles.store', $workspace), [])->assertRedirect()->assertSessionHasNoErrors();
    $article = $workspace->articles()->sole();
    expect($article->title)->toBe('')->and($article->navigationNode)->not->toBeNull();
    $this->putJson(route('articles.update', [$workspace, $article]), ['title' => 'Titel'])->assertOk()->assertJsonPath('title', 'Titel');
    $this->putJson(route('articles.update', [$workspace, $article]), ['title' => ''])->assertOk()->assertJsonPath('title', '');
    expect($article->fresh()->title)->toBe('');
});

test('collection documents expose the same workspace templates via both URLs for members only', function () {
    $workspace = Workspace::factory()->create(['name' => 'Team', 'slug' => 'team']);
    $owner = User::factory()->create();
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $collection = $workspace->collections()->create(['name' => 'Recipes']);
    $template = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Recipe', 'is_template' => true, 'template_collection_id' => $collection->id]);
    $id = $this->actingAs($owner)->postJson(route('collections.entries.store', [$workspace, $collection]), [])->assertCreated()->json('id');
    $entry = $collection->articles()->findOrFail($id);
    $shortUrl = route('public-articles.show', $entry->public_id);
    foreach ([route('articles.show', [$workspace, $entry]), $shortUrl] as $url) {
        $this->get($url)->assertOk()->assertInertia(fn ($page) => $page
            ->where('article.collection_id', $collection->id)
            ->has('templates', 1)
            ->where('templates.0.id', $template->id)
            ->where('templates.0.template_collection_id', $collection->id));
    }

    $recipient = User::factory()->create();
    $entry->shares()->forceCreate(['invited_by' => $owner->id, 'recipient_user_id' => $recipient->id, 'recipient_email' => $recipient->email,
        'permission' => 'view', 'token_hash' => hash('sha256', 'entry'), 'accepted_at' => now()]);
    $this->actingAs($recipient)->get($shortUrl)->assertOk()->assertInertia(fn ($page) => $page->has('templates', 0));
});

test('a bound template exposes only its schema and copies property blocks into independent collection entries', function () {
    $workspace = Workspace::factory()->create(['name' => 'Team', 'slug' => 'team']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Training']);
    $other = $workspace->collections()->create(['name' => 'Other']);
    $property = $collection->properties()->create(['type' => 'repeater', 'name' => 'Sets', 'key' => 'sets',
        'configuration' => ['fields' => [['type' => 'number', 'key' => 'weight', 'label' => 'Weight']]]]);
    $template = Article::factory()->create(['workspace_id' => $workspace->id, 'is_template' => true, 'title' => 'Template']);
    $block = ['id' => 'source', 'type' => 'property_block', 'propertyId' => $property->id, 'display' => 'table',
        'allowAddRows' => true, 'allowEditRows' => true, 'children' => [['text' => '']]];
    $template->document()->create(['content' => [$block]]);
    $url = route('templates.collection', [$workspace, $template]);
    $this->actingAs($editor)->patch($url, ['collection_id' => $collection->id, 'previous_id' => null])->assertRedirect()->assertSessionHasNoErrors();
    $this->get(route('articles.show', [$workspace, $template]))->assertOk()->assertInertia(fn ($page) => $page
        ->where('article.collection_id', null)->where('article.template_collection_id', $collection->id)
        ->where('propertyInspector', null)->has('templateBinding.properties', 1)
        ->where('templateBinding.properties.0.id', $property->id)
        ->where('templateBinding.properties.0.configuration.fields.0.key', 'weight'));
    expect($collection->articles()->count())->toBe(0);
    $this->putJson(route('collections.update', [$workspace, $other]), ['default_template_id' => $template->id])->assertUnprocessable();
    $this->postJson(route('collections.entries.store', [$workspace, $other]), ['template_id' => $template->id])->assertNotFound();
    $this->postJson(route('articles.store', $workspace), ['template_id' => $template->id])->assertNotFound();
    $this->put(route('collections.update', [$workspace, $collection]), ['default_template_id' => $template->id])->assertSessionHasNoErrors();
    $this->patchJson($url, ['collection_id' => $other->id, 'previous_id' => $collection->id])->assertUnprocessable();
    $this->postJson(route('collections.entries.store', [$workspace, $collection]), [])->assertCreated();
    $entry = $collection->articles()->sole();
    expect($entry->document->content[0])->toMatchArray(Arr::except($block, ['id']))
        ->and($entry->document->content[0]['id'])->not->toBe('source')
        ->and($entry->propertyValues()->count())->toBe(0);
    $this->getJson(route('articles.template-content', [$workspace, $entry, $template]))->assertOk();
    $this->post(route('templates.store', $workspace), ['source_id' => $entry->id])->assertRedirect();
    expect($workspace->articles()->where('is_template', true)->whereKeyNot($template->id)->sole()->template_collection_id)->toBe($collection->id);
});

test('template bindings are optional, version checked and restricted to editors in the same workspace', function () {
    $workspace = Workspace::factory()->create(['name' => 'Team', 'slug' => 'team']);
    $collection = $workspace->collections()->create(['name' => 'Books']);
    $foreign = Workspace::factory()->create(['name' => 'Other', 'slug' => 'other'])->collections()->create(['name' => 'Private']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $template = Article::factory()->create(['workspace_id' => $workspace->id, 'is_template' => true, 'title' => 'Template']);
    $url = route('templates.collection', [$workspace, $template]);
    $bind = ['collection_id' => $collection->id, 'previous_id' => null];
    $this->actingAs($user)->patchJson($url, $bind)->assertForbidden();
    $workspace->members()->updateExistingPivot($user, ['role' => 'editor']);
    $this->patchJson($url, ['collection_id' => $foreign->id, 'previous_id' => null])->assertUnprocessable();
    $this->patch($url, $bind)->assertRedirect()->assertSessionHasNoErrors();
    $this->patchJson($url, ['collection_id' => null, 'previous_id' => null])->assertUnprocessable();
    $this->patch($url, ['collection_id' => null, 'previous_id' => $collection->id])->assertSessionHasNoErrors();
    expect($template->fresh()->template_collection_id)->toBeNull();
    $this->patch($url, $bind)->assertSessionHasNoErrors();
    $collection->delete();
    expect($template->fresh()->template_collection_id)->toBeNull();
});
