<?php

use App\Models\User;
use Illuminate\Support\Facades\Http;

test('proxies validated bible references for authenticated users', function () {
    Http::fake(['127.0.0.1:8080/*' => Http::response(['translation' => 'sch_esword', 'book' => 'Johannes', 'verses' => [['verse' => 16, 'text' => 'Text']]])]);
    $this->actingAs(User::factory()->create())->getJson(route('bible.show', ['kind' => 'verses', 'translation' => 'sch_esword', 'book' => 'johannes', 'chapter' => 3, 'start' => 16, 'end' => 18]))->assertOk()->assertJsonPath('verses.0.text', 'Text');
    Http::assertSent(fn ($request) => str_contains($request->url(), '/verses/johannes/3:16-18') && $request['translation'] === 'sch_esword');
});

test('rejects invalid requests and translation fallback', function () {
    $user = User::factory()->create();
    $this->getJson(route('bible.show', ['kind' => 'schema', 'translation' => 'sch_esword']))->assertUnauthorized();
    $this->actingAs($user)->getJson(route('bible.show', ['kind' => 'verses', 'translation' => 'sch_esword', 'book' => '../x', 'chapter' => 1, 'start' => 3, 'end' => 1]))->assertUnprocessable();
    Http::fake(['*' => Http::response(['translation' => 'bsb_esword', 'schema' => []])]);
    $this->getJson(route('bible.show', ['kind' => 'schema', 'translation' => 'sch_esword']))->assertStatus(502);
});

test('supports all bundled translations for schemas and rejects unknown translations', function (string $translation) {
    Http::fake(['*' => Http::response(['translation' => $translation, 'schema' => [['id' => 'johannes', 'name' => 'Johannes', 'verses' => ['3' => 36]]]])]);
    $this->actingAs(User::factory()->create())->getJson(route('bible.show', ['kind' => 'schema', 'translation' => $translation]))
        ->assertOk()->assertJsonPath('translation', $translation)->assertJsonPath('schema.0.id', 'johannes');
    Http::assertSent(fn ($request) => $request['translation'] === $translation);
})->with(['sch_esword', 'bsb_esword', 'fra_esword', 'sbl_esword', 'wlc_esword']);

test('does not request unknown translations from the bible api', function () {
    Http::fake();
    $this->actingAs(User::factory()->create())->getJson(route('bible.show', ['kind' => 'schema', 'translation' => 'unknown']))->assertUnprocessable();
    Http::assertNothingSent();
});

test('proxies the metadata for available translations without selecting one', function () {
    Http::fake(['*' => Http::response(['translations' => [
        ['translation' => 'wlc_esword', 'name' => 'Westminster-Leningrad Codex', 'lang' => 'hb', 'font' => 'hebrew', 'direction' => 'rtl'],
        ['translation' => 'sbl_esword', 'name' => 'SBL Greek New Testament', 'lang' => 'gr', 'font' => 'greek', 'direction' => 'ltr'],
    ]])]);
    $this->actingAs(User::factory()->create())->getJson(route('bible.show', ['kind' => 'translations']))
        ->assertOk()->assertJsonPath('translations.0.direction', 'rtl')->assertJsonPath('translations.1.font', 'greek');
    Http::assertSent(fn ($request) => str_ends_with($request->url(), '/translations'));
});
