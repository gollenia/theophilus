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
