<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\Http;

beforeEach(function (): void {
    $this->user = User::factory()->create();
    $this->user->forceFill(['openai_api_key' => 'sk-personal-key'])->save();
    $this->workspace = Workspace::query()->create(['name' => 'Test', 'slug' => 'text-smoothing']);
    $this->workspace->members()->attach($this->user, ['role' => 'editor']);
    $this->article = Article::query()->forceCreate(['workspace_id' => $this->workspace->id, 'title' => 'Dokument']);
    $this->document = $this->article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Hallo Welt']]]], 'content_version' => 1]);
    $this->url = route('articles.smooth-text.store', [$this->workspace, $this->article]);
});

test('returns smoothed paragraphs without modifying the saved document', function (): void {
    Http::fake(['api.openai.com/*' => Http::response(['output' => [['content' => [['type' => 'output_text', 'text' => json_encode(['blocks' => [['id' => 0, 'text' => 'Hallo, Welt!']]], JSON_THROW_ON_ERROR)]]]]])]);
    $this->actingAs($this->user)->postJson($this->url, ['blocks' => [['id' => 0, 'text' => 'Hallo Welt']]])
        ->assertOk()->assertJsonPath('blocks.0.text', 'Hallo, Welt!');
    expect($this->document->fresh()->content[0]['children'][0]['text'])->toBe('Hallo Welt');
    Http::assertSent(fn ($request): bool => $request->hasHeader('Authorization', 'Bearer sk-personal-key') && $request['store'] === false);
});

test('requires edit permission and a personal key', function (): void {
    Http::fake();
    $viewer = User::factory()->create();
    $this->workspace->members()->attach($viewer, ['role' => 'viewer']);
    $body = ['blocks' => [['id' => 0, 'text' => 'Hallo']]];
    $this->actingAs($viewer)->postJson($this->url, $body)->assertForbidden();
    $this->user->forceFill(['openai_api_key' => null])->save();
    $this->actingAs($this->user)->postJson($this->url, $body)->assertUnprocessable();
    Http::assertNothingSent();
});

test('rejects invalid input and invented output identifiers', function (): void {
    Http::fake(['api.openai.com/*' => Http::response(['output' => [['content' => [['type' => 'output_text', 'text' => json_encode(['blocks' => [['id' => 99, 'text' => 'Falsch']]], JSON_THROW_ON_ERROR)]]]]])]);
    $this->actingAs($this->user)->postJson($this->url, ['blocks' => [['id' => 0, 'text' => 'Hallo', 'extra' => 'x']]])->assertUnprocessable();
    $this->postJson($this->url, ['blocks' => [['id' => 0, 'text' => 'Hallo']]])->assertStatus(502);
});

test('sends each user key with the configured model and strict private output schema', function (): void {
    config(['services.openai.text_model' => 'configured-text-model']);
    Http::preventStrayRequests();
    Http::fake(['api.openai.com/v1/responses' => Http::response(['output' => [['content' => [['type' => 'output_text', 'text' => '{"blocks":[{"id":0,"text":"Korrigiert"}]}']]]]])]);
    $other = User::factory()->create(['openai_api_key' => 'sk-other-key']);
    $this->workspace->members()->attach($other, ['role' => 'editor']);
    $body = ['blocks' => [['id' => 0, 'text' => 'Eingabe']]];

    $this->actingAs($this->user)->postJson($this->url, $body)->assertOk();
    $this->actingAs($other)->postJson($this->url, $body)->assertOk();

    Http::assertSentCount(2);
    foreach (['sk-personal-key', 'sk-other-key'] as $key) {
        Http::assertSent(function ($request) use ($key): bool {
            $format = $request['text']['format'];
            $schema = $format['schema'];

            return $request->hasHeader('Authorization', 'Bearer '.$key)
                && $request['model'] === 'configured-text-model'
                && $request['store'] === false
                && $format['type'] === 'json_schema' && $format['strict'] === true
                && $schema['additionalProperties'] === false && $schema['required'] === ['blocks']
                && $schema['properties']['blocks']['items']['additionalProperties'] === false
                && $schema['properties']['blocks']['items']['required'] === ['id', 'text']
                && str_contains(json_encode($request['input'], JSON_THROW_ON_ERROR), 'Eingabe');
        });
    }
});

test('reports invalid or unavailable AI responses without changing the document', function (string $content, int $status): void {
    Http::preventStrayRequests();
    Http::fake(['api.openai.com/v1/responses' => Http::response(['output' => [['content' => [['type' => 'output_text', 'text' => $content]]]]], $status)]);

    $this->actingAs($this->user)->postJson($this->url, ['blocks' => [
        ['id' => 0, 'text' => 'Hallo'], ['id' => 1, 'text' => 'Welt'],
    ]])->assertStatus(502)->assertJsonPath('message', 'Der Text konnte nicht geglättet werden. Bitte prüfe deinen API-Schlüssel und versuche es erneut.');

    expect($this->document->fresh()->content[0]['children'][0]['text'])->toBe('Hallo Welt');
    Http::assertSentCount(1);
})->with([
    'provider error' => ['', 401],
    'malformed JSON' => ['{', 200],
    'missing block' => ['{"blocks":[{"id":0,"text":"Hallo"}]}', 200],
    'duplicate ID' => ['{"blocks":[{"id":0,"text":"Hallo"},{"id":0,"text":"Welt"}]}', 200],
    'empty text' => ['{"blocks":[{"id":0,"text":"Hallo"},{"id":1,"text":"  "}]}', 200],
    'oversized text' => [json_encode(['blocks' => [['id' => 0, 'text' => 'Hallo'], ['id' => 1, 'text' => str_repeat('x', 1013)]]], JSON_THROW_ON_ERROR), 200],
]);
