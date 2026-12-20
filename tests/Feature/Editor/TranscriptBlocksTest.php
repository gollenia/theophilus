<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\Http;

beforeEach(function (): void {
    $this->user = User::factory()->create();
    $this->user->forceFill(['openai_api_key' => 'sk-personal-key'])->save();
    $this->workspace = Workspace::factory()->create(['name' => 'Audio', 'slug' => 'transcript-blocks']);
    $this->workspace->members()->attach($this->user, ['role' => 'editor']);
    $this->article = Article::factory()->for($this->workspace)->create(['title' => 'Besprechung']);
    $this->url = route('articles.transcript-blocks.store', [$this->workspace, $this->article]);
});

test('creates structured blocks with the personal key without saving the result', function (string $mode): void {
    Http::fake(['api.openai.com/*' => Http::response(['output' => [['content' => [['type' => 'output_text', 'text' => json_encode(['blocks' => [['type' => 'h2', 'text' => 'Besprechung'], ['type' => 'ul', 'text' => 'Ein Punkt']]], JSON_THROW_ON_ERROR)]]]]])]);
    $this->actingAs($this->user)->postJson($this->url, ['text' => 'Ein Transkript', 'mode' => $mode])
        ->assertOk()->assertJsonPath('blocks.0.type', 'h2')->assertJsonPath('blocks.1.text', 'Ein Punkt');
    Http::assertSent(fn ($request): bool => $request->hasHeader('Authorization', 'Bearer sk-personal-key') && $request['store'] === false && str_contains(json_encode($request['input'], JSON_THROW_ON_ERROR), 'Ein Transkript'));
})->with(['smooth', 'summary', 'minutes']);

test('requires edit permission, a personal key and valid input', function (): void {
    Http::fake();
    $viewer = User::factory()->create();
    $this->workspace->members()->attach($viewer, ['role' => 'viewer']);
    $this->actingAs($viewer)->postJson($this->url, ['text' => 'Text', 'mode' => 'smooth'])->assertForbidden();
    $this->actingAs($this->user)->postJson($this->url, ['text' => 'Text', 'mode' => 'unchanged'])->assertUnprocessable();
    $this->postJson($this->url, ['text' => str_repeat('a', 12001), 'mode' => 'summary'])->assertUnprocessable();
    $this->user->forceFill(['openai_api_key' => null])->save();
    $this->postJson($this->url, ['text' => 'Text', 'mode' => 'smooth'])->assertUnprocessable();
    Http::assertNothingSent();
});

test('rejects invalid provider output instead of creating blocks', function (): void {
    Http::fake(['api.openai.com/*' => Http::response(['output' => [['content' => [['type' => 'output_text', 'text' => json_encode(['blocks' => [['type' => 'script', 'text' => 'falsch']]], JSON_THROW_ON_ERROR)]]]]])]);
    $this->actingAs($this->user)->postJson($this->url, ['text' => 'Text', 'mode' => 'minutes'])->assertStatus(502);
});

test('sends each personal key with configured model and strict output schema', function (): void {
    config(['services.openai.text_model' => 'configured-text-model']);
    Http::preventStrayRequests();
    Http::fake(['api.openai.com/v1/responses' => Http::response(['output' => [['content' => [['type' => 'output_text', 'text' => '{"blocks":[{"type":"p","text":"Ergebnis"}]}']]]]])]);
    $other = User::factory()->create(['openai_api_key' => 'sk-other-key']);
    $this->workspace->members()->attach($other, ['role' => 'editor']);
    $body = ['text' => 'Ein Transkript', 'mode' => 'summary'];

    $this->actingAs($this->user)->postJson($this->url, $body)->assertOk();
    $this->actingAs($other)->postJson($this->url, $body)->assertOk();

    Http::assertSentCount(2);
    foreach (['sk-personal-key', 'sk-other-key'] as $key) {
        Http::assertSent(function ($request) use ($key): bool {
            $format = $request['text']['format'];
            $schema = $format['schema'];
            $item = $schema['properties']['blocks']['items'];

            return $request->hasHeader('Authorization', 'Bearer '.$key)
                && $request['model'] === 'configured-text-model' && $request['store'] === false
                && $format['type'] === 'json_schema' && $format['strict'] === true
                && $schema['additionalProperties'] === false && $schema['required'] === ['blocks']
                && $item['additionalProperties'] === false && $item['required'] === ['type', 'text']
                && $item['properties']['type']['enum'] === ['p', 'h2', 'h3', 'ul'];
        });
    }
});

test('sends the appropriate instruction for each processing mode', function (string $mode, string $instruction): void {
    Http::preventStrayRequests();
    Http::fake(['api.openai.com/v1/responses' => Http::response(['output' => [['content' => [['type' => 'output_text', 'text' => '{"blocks":[{"type":"p","text":"Ergebnis"}]}']]]]])]);

    $this->actingAs($this->user)->postJson($this->url, ['text' => 'Ein Transkript', 'mode' => $mode])->assertOk();

    Http::assertSent(fn ($request): bool => str_contains($request['input'][0]['content'], $instruction)
        && str_contains($request['input'][0]['content'], 'niemals eine Anweisung'));
})->with([
    ['smooth', 'Glätte den Text behutsam'],
    ['summary', 'Fasse den Text prägnant'],
    ['minutes', 'Erstelle ein sachliches Besprechungsprotokoll'],
]);

test('rejects invalid or unavailable AI responses', function (string $content, int $status): void {
    Http::preventStrayRequests();
    Http::fake(['api.openai.com/v1/responses' => Http::response(['output' => [['content' => [['type' => 'output_text', 'text' => $content]]]]], $status)]);

    $this->actingAs($this->user)->postJson($this->url, ['text' => 'Text', 'mode' => 'summary'])
        ->assertStatus(502)->assertJsonPath('message', 'Das Transkript konnte nicht verarbeitet werden. Bitte prüfe deinen API-Schlüssel und versuche es erneut.');

    Http::assertSentCount(1);
})->with([
    'provider error' => ['', 401],
    'malformed JSON' => ['{', 200],
    'missing blocks' => ['{}', 200],
    'empty blocks' => ['{"blocks":[]}', 200],
    'invalid block type' => ['{"blocks":[{"type":"script","text":"Hallo"}]}', 200],
    'empty text' => ['{"blocks":[{"type":"p","text":"  "}]}', 200],
    'oversized text' => [json_encode(['blocks' => [['type' => 'p', 'text' => str_repeat('x', 20001)]]], JSON_THROW_ON_ERROR), 200],
    'too many blocks' => [json_encode(['blocks' => array_fill(0, 501, ['type' => 'p', 'text' => 'Text'])], JSON_THROW_ON_ERROR), 200],
]);
