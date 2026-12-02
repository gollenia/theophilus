<?php

use App\Models\User;
use Illuminate\Support\Facades\Http;

test('proxies validated bible references for authenticated users', function () {
    Http::fake(['127.0.0.1:8080/*' => Http::response(['translation' => 'de', 'book' => 'Johannes', 'verses' => [['verse' => 16, 'text' => 'Text']]])]);
    $this->actingAs(User::factory()->create())->getJson(route('bible.show', ['kind' => 'verses', 'translation' => 'de', 'book' => 'john', 'chapter' => 3, 'start' => 16, 'end' => 18]))->assertOk()->assertJsonPath('verses.0.text', 'Text');
    Http::assertSent(fn ($request) => str_contains($request->url(), '/verses/john/3:16-18') && $request['translation'] === 'de');
});

test('rejects invalid requests and translation fallback', function () {
    $user = User::factory()->create();
    $this->getJson(route('bible.show', ['kind' => 'schema', 'translation' => 'de']))->assertUnauthorized();
    $this->actingAs($user)->getJson(route('bible.show', ['kind' => 'verses', 'translation' => 'de', 'book' => '../x', 'chapter' => 1, 'start' => 3, 'end' => 1]))->assertUnprocessable();
    Http::fake(['*' => Http::response(['translation' => 'en', 'schema' => []])]);
    $this->getJson(route('bible.show', ['kind' => 'schema', 'translation' => 'de']))->assertStatus(502);
});
