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
    Http::assertSent(fn ($request): bool => $request->hasHeader('Authorization', 'Bearer sk-personal-key') && $request['store'] === false && str_contains($request['input'], 'Ein Transkript'));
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
