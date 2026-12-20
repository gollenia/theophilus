<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\Http;

beforeEach(function (): void {
    $this->user = User::factory()->create();
    $this->user->forceFill(['openai_api_key' => 'sk-personal-key'])->save();
    $this->workspace = Workspace::query()->create(['name' => 'Test', 'slug' => 'smart-fill']);
    $this->workspace->members()->attach($this->user, ['role' => 'editor']);
    $this->collection = $this->workspace->collections()->create(['name' => 'Beispiele']);
    $this->property = $this->collection->properties()->create(['key' => 'zusammenfassung', 'name' => 'Zusammenfassung', 'type' => 'text']);
    $this->article = Article::query()->forceCreate(['workspace_id' => $this->workspace->id, 'collection_id' => $this->collection->id, 'title' => 'Beispiel']);
    $this->article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Das Treffen findet am Montag statt.']]]], 'content_version' => 1]);
    $this->url = route('collections.smart-fill.store', [$this->workspace, $this->collection]);
});

test('creates a preview from selected documents without writing property values', function (): void {
    Http::fake(['api.openai.com/*' => Http::response(['output' => [['type' => 'message', 'content' => [['type' => 'output_text', 'text' => json_encode(['suggestions' => [['article_id' => $this->article->id, 'value' => 'Treffen am Montag', 'option_ids' => [], 'reason' => 'Steht im Dokument.']]], JSON_THROW_ON_ERROR)]]]]])]);
    $this->actingAs($this->user)->postJson($this->url, ['property_id' => $this->property->id, 'article_ids' => [$this->article->id]])
        ->assertOk()->assertJsonPath('suggestions.0.value', 'Treffen am Montag')->assertJsonPath('suggestions.0.revision', 0);
    expect($this->article->propertyValues()->count())->toBe(0);
    Http::assertSent(fn ($request): bool => $request->hasHeader('Authorization', 'Bearer sk-personal-key') && $request['store'] === false && str_contains(json_encode($request['input'], JSON_THROW_ON_ERROR), 'Das Treffen findet am Montag statt.'));
});

test('skips filled cells and empty documents without sending them to openai', function (): void {
    Http::fake();
    $this->article->propertyValues()->forceCreate(['property_id' => $this->property->id, 'value_text' => 'Bereits vorhanden']);
    $empty = Article::query()->forceCreate(['workspace_id' => $this->workspace->id, 'collection_id' => $this->collection->id, 'title' => 'Leer']);
    $this->actingAs($this->user)->postJson($this->url, ['property_id' => $this->property->id, 'article_ids' => [$this->article->id, $empty->id]])
        ->assertOk()->assertJsonPath('suggestions', [])->assertJsonPath('skipped', 2);
    Http::assertNothingSent();
});

test('requires editor access, personal key, and entries from this collection', function (): void {
    $viewer = User::factory()->create();
    $this->workspace->members()->attach($viewer, ['role' => 'viewer']);
    $this->actingAs($viewer)->postJson($this->url, ['property_id' => $this->property->id, 'article_ids' => [$this->article->id]])->assertForbidden();
    $foreign = Article::query()->forceCreate(['workspace_id' => $this->workspace->id, 'title' => 'Fremd']);
    $this->actingAs($this->user)->postJson($this->url, ['property_id' => $this->property->id, 'article_ids' => [$foreign->id]])->assertNotFound();
    $this->user->forceFill(['openai_api_key' => null])->save();
    $this->postJson($this->url, ['property_id' => $this->property->id, 'article_ids' => [$this->article->id]])->assertUnprocessable();
});

test('rejects invented or foreign option identifiers', function (): void {
    $optionProperty = $this->collection->properties()->create(['key' => 'auswahl', 'name' => 'Auswahl', 'type' => 'select']);
    $option = $optionProperty->options()->forceCreate(['value' => 'bekannt', 'label' => 'Bekannt', 'position' => 0]);
    Http::fake(['api.openai.com/*' => Http::response(['output' => [['content' => [['type' => 'output_text', 'text' => json_encode(['suggestions' => [['article_id' => $this->article->id, 'value' => null, 'option_ids' => [$option->id + 999], 'reason' => 'Erfunden']]], JSON_THROW_ON_ERROR)]]]]])]);
    $this->actingAs($this->user)->postJson($this->url, ['property_id' => $optionProperty->id, 'article_ids' => [$this->article->id]])->assertOk()->assertJsonPath('suggestions', []);
});

test('applying to a cell that became nonempty is rejected even if its revision did not change', function (): void {
    $this->article->propertyValues()->forceCreate(['property_id' => $this->property->id, 'value_text' => 'Neu gesetzt', 'revision' => 0]);
    $this->actingAs($this->user)->putJson(route('collections.cells.update', [$this->workspace, $this->collection, $this->article, $this->property]), [
        'revision' => 0, 'only_if_empty' => true, 'value' => 'KI-Vorschlag',
    ])->assertStatus(409);
    expect($this->article->propertyValues()->sole()->value_text)->toBe('Neu gesetzt');
});

test('sends personal keys with the configured model and the strict nullable suggestion schema', function (): void {
    config(['services.openai.smart_fill_model' => 'configured-smart-fill-model']);
    Http::preventStrayRequests();
    Http::fake(['api.openai.com/v1/responses' => Http::response(['output' => [['content' => [['type' => 'output_text', 'text' => '{"suggestions":[]}']]]]])]);
    $other = User::factory()->create(['openai_api_key' => 'sk-other-key']);
    $this->workspace->members()->attach($other, ['role' => 'editor']);
    $body = ['property_id' => $this->property->id, 'article_ids' => [$this->article->id]];

    $this->actingAs($this->user)->postJson($this->url, $body)->assertOk()->assertJsonPath('suggestions', []);
    $this->actingAs($other)->postJson($this->url, $body)->assertOk()->assertJsonPath('suggestions', []);

    Http::assertSentCount(2);
    foreach (['sk-personal-key', 'sk-other-key'] as $key) {
        Http::assertSent(function ($request) use ($key): bool {
            $format = $request['text']['format'];
            $schema = $format['schema'];
            $item = $schema['properties']['suggestions']['items'];

            return $request->hasHeader('Authorization', 'Bearer '.$key)
                && $request['model'] === 'configured-smart-fill-model' && $request['store'] === false
                && $format['type'] === 'json_schema' && $format['strict'] === true
                && $schema['additionalProperties'] === false && $schema['required'] === ['suggestions']
                && $item['additionalProperties'] === false
                && $item['required'] === ['article_id', 'value', 'option_ids', 'reason']
                && $item['properties']['value']['type'] === ['string', 'null']
                && $item['properties']['option_ids']['items']['type'] === 'integer';
        });
    }
});

test('returns valid selection suggestions without writing them', function (): void {
    $property = $this->collection->properties()->create(['key' => 'auswahl', 'name' => 'Auswahl', 'type' => 'select']);
    $option = $property->options()->forceCreate(['value' => 'bekannt', 'label' => 'Bekannt', 'position' => 0]);
    Http::preventStrayRequests();
    Http::fake(['api.openai.com/v1/responses' => Http::response(['output' => [['content' => [['type' => 'output_text', 'text' => json_encode(['suggestions' => [['article_id' => $this->article->id, 'value' => null, 'option_ids' => [$option->id], 'reason' => 'Steht im Text']]], JSON_THROW_ON_ERROR)]]]]])]);

    $this->actingAs($this->user)->postJson($this->url, ['property_id' => $property->id, 'article_ids' => [$this->article->id]])
        ->assertOk()->assertJsonPath('suggestions.0.value', null)->assertJsonPath('suggestions.0.option_ids', [$option->id]);

    expect($this->article->propertyValues()->count())->toBe(0);
    Http::assertSentCount(1);
});

test('reports invalid or unavailable AI responses', function (string $content, int $status): void {
    Http::preventStrayRequests();
    Http::fake(['api.openai.com/v1/responses' => Http::response(['output' => [['content' => [['type' => 'output_text', 'text' => $content]]]]], $status)]);

    $this->actingAs($this->user)->postJson($this->url, ['property_id' => $this->property->id, 'article_ids' => [$this->article->id]])
        ->assertStatus(502)->assertJsonPath('message', 'Die Vorschläge konnten nicht erstellt werden. Bitte prüfe deinen API-Schlüssel und versuche es erneut.');

    expect($this->article->propertyValues()->count())->toBe(0);
    Http::assertSentCount(1);
})->with([
    'provider error' => ['', 401],
    'malformed JSON' => ['{', 200],
    'missing suggestions' => ['{}', 200],
    'invalid suggestions' => ['{"suggestions":"invalid"}', 200],
]);
