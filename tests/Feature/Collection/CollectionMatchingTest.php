<?php

use App\Models\Article;
use App\Models\PropertyValue;
use App\Models\Tag;
use App\Models\TagLink;
use App\Models\User;
use App\Models\Workspace;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Kitchen', 'slug' => 'kitchen']);
    $workspace->members()->attach($user, ['role' => 'editor']);
    $target = $workspace->collections()->create(['name' => 'Recipes']);
    $target->views()->create(['workspace_id' => $workspace->id, 'presentation_type' => 'table', 'name' => 'Table', 'query_definition' => ['sorts' => []]]);
    $needed = $target->properties()->create(['key' => 'food', 'type' => 'catalog', 'name' => 'Food', 'configuration' => ['catalog_id' => 'ingredients']]);
    $source = $workspace->collections()->create(['name' => 'Stock']);
    $stock = $source->properties()->create(['key' => 'items', 'name' => 'Items', 'type' => 'repeater', 'configuration' => ['fields' => [
        ['key' => 'food', 'type' => 'catalog', 'catalog_id' => 'ingredients', 'label' => 'Food'],
        ['key' => 'ready', 'type' => 'boolean', 'label' => 'Ready'],
    ]]]);
    $entry = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $source->id, 'title' => 'A']);
    PropertyValue::query()->forceCreate(['article_id' => $entry->id, 'property_id' => $stock->id, 'value_text' => '[{"food":"apple","ready":true}]']);
    $this->actingAs($user)->postJson(route('collections.view.store', [$workspace, $target]), ['presentation_type' => 'matching'])->assertOk();
    $this->url = route('collections.matching.show', [$workspace, $target]);
    $this->config = ['catalog' => 'ingredients', 'fields' => [['property_id' => $needed->id]], 'source' => $source->id, 'stock' => [['property_id' => $stock->id, 'field' => 'food']], 'filters' => ['combinator' => 'and', 'rules' => [['property_id' => $stock->id, 'field' => 'ready', 'operator' => 'is', 'value' => 'true']]]];
    $this->workspace = $workspace;
    $this->target = $target;
    $this->stock = $stock;
});

test('matching stores stable references and loads a fresh inventory only on demand', function () {
    $this->putJson($this->url, $this->config)->assertOk();
    $this->get(route('collections.show', [$this->workspace, $this->target]))->assertInertia(fn (Assert $page) => $page
        ->where('matchingView.view.settings.matching.stock.0.field', 'food')
        ->where('matchingView.sources.0.id', $this->config['source'])->missing('matchingView.entries'));
    $this->getJson($this->url)->assertOk()->assertJsonPath('entries.0.property_values.0.value_text', '[{"food":"apple","ready":true}]');
    $this->stock->values()->update(['value_text' => '[]']);
    $this->getJson($this->url)->assertOk()->assertJsonPath('entries.0.property_values.0.value_text', '[]');
    $this->stock->update(['configuration' => ['fields' => [$this->stock->configuration['fields'][0]]]]);
    $this->getJson($this->url)->assertUnprocessable();
});

test('matching rejects incompatible catalogs, invalid rules and sources in another workspace', function () {
    $this->putJson($this->url, ['catalog' => 'other'] + $this->config)->assertUnprocessable();
    $config = $this->config;
    $config['filters']['rules'][0]['operator'] = 'contains';
    $this->putJson($this->url, $config)->assertUnprocessable();
    $foreign = Workspace::query()->create(['name' => 'Other', 'slug' => 'other'])->collections()->create(['name' => 'Secret']);
    $this->getJson($this->url.'?source='.$foreign->id)->assertNotFound();
    $this->putJson($this->url, ['source' => $foreign->id] + $this->config)->assertNotFound();
    $this->putJson($this->url, ['stock' => [], 'source' => null, 'filters' => ['combinator' => 'and', 'rules' => []]] + $this->config)->assertOk();
});

test('viewers can read inventory but cannot configure matching and outsiders cannot read it', function () {
    $this->putJson($this->url, $this->config)->assertOk();
    $viewer = User::factory()->create();
    $this->actingAs($viewer)->getJson($this->url)->assertForbidden();
    $this->workspace->members()->attach($viewer, ['role' => 'viewer']);
    $this->getJson($this->url)->assertOk();
    $this->putJson($this->url, $this->config)->assertForbidden();
});

test('duplicating a matching view remaps the target and preserves external inventory references', function () {
    $this->putJson($this->url, $this->config)->assertOk();
    $this->post(route('collections.duplicate', [$this->workspace, $this->target]))->assertRedirect()->assertSessionHasNoErrors();
    $copy = $this->workspace->collections()->latest('id')->firstOrFail();
    $matching = $copy->views()->where('presentation_type', 'matching')->sole()->settings['matching'];
    expect($matching['fields'][0]['property_id'])->toBe($copy->properties()->sole()->id)
        ->not->toBe($this->config['fields'][0]['property_id'])
        ->and($matching['stock'])->toBe($this->config['stock'])
        ->and($matching['source'])->toBe($this->config['source']);
});

test('matching offers only active sources with a shared direct or repeater catalog', function () {
    foreach (['Direct' => 'ingredients', 'Different' => 'places', 'Archived' => 'ingredients'] as $name => $code) {
        $source = $this->workspace->collections()->create(['name' => $name, 'archived_at' => $name === 'Archived' ? now() : null]);
        $source->properties()->create(['key' => 'items', 'name' => 'Items', 'type' => 'catalog', 'configuration' => ['catalog_id' => $code, 'multiple' => true]]);
    }
    $this->workspace->collections()->create(['name' => 'Empty']);
    $url = route('collections.show', [$this->workspace, $this->target]);
    $this->get($url)->assertInertia(fn (Assert $page) => $page
        ->has('matchingView.sources', 2)
        ->where('matchingView.sources.0.name', 'Direct')
        ->where('matchingView.sources.0.catalogs', ['ingredients'])
        ->where('matchingView.sources.1.name', 'Stock')
        ->where('matchingView.sources.1.catalogs', ['ingredients']));

    $this->target->properties()->create(['key' => 'places', 'name' => 'Places', 'type' => 'catalog', 'configuration' => ['catalog_id' => 'places']]);
    $this->get($url)->assertInertia(fn (Assert $page) => $page
        ->has('matchingView.sources', 3)
        ->where('matchingView.sources.0.name', 'Different')
        ->where('matchingView.sources.0.catalogs', ['places']));
});

test('source filters expose catalog choices and accept selections on repeater fields', function () {
    $this->getJson($this->url.'?source='.$this->config['source'])->assertOk()->assertJsonStructure(['catalogs' => ['ingredients' => ['items']]]);
    $config = $this->config;
    $config['filters']['rules'] = [['property_id' => $this->stock->id, 'field' => 'food', 'operator' => 'any_of', 'value' => '["apple","pear"]']];
    $this->putJson($this->url, $config)->assertOk();
    $this->getJson($this->url)->assertOk()->assertJsonPath('matching.filters.rules.0.value', '["apple","pear"]');
    $config['filters']['rules'][0]['operator'] = 'all_of';
    $this->putJson($this->url, $config)->assertStatus(422);
    $config['filters']['rules'][0]['operator'] = 'none_of';
    $config['filters']['rules'][0]['value'] = '[]';
    $this->putJson($this->url, $config)->assertStatus(422);
});

test('shared source filters only see shared article tags', function () {
    $source = $this->stock->collection;
    $field = $source->properties()->create(['type' => 'tags', 'key' => 'tags', 'name' => 'Tags']);
    $article = $source->articles()->firstOrFail();
    $shared = Tag::query()->create(['workspace_id' => $this->workspace->id, 'name' => 'Shared', 'color' => 'red']);
    $private = Tag::query()->create(['user_id' => auth()->id(), 'name' => 'Private', 'color' => 'blue']);
    foreach ([$shared, $private] as $tag) {
        TagLink::query()->create(['article_id' => $article->id, 'kind' => 'article', 'tag_id' => $tag->id]);
    }
    $config = $this->config;
    $config['filters']['rules'] = [['property_id' => $field->id, 'operator' => 'any_of', 'value' => json_encode([(string) $shared->id])]];
    $this->putJson($this->url, $config)->assertOk();
    $this->getJson($this->url)->assertOk()->assertJsonPath('entries.0.tag_ids', [$shared->id]);
});
