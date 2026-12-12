<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use App\Services\GotenbergPdf;
use Illuminate\Http\Client\Request;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    config(['services.gotenberg.url' => 'http://pdf-internal:3000', 'services.gotenberg.username' => 'test-user', 'services.gotenberg.password' => 'test-password']);
});

test('sends html and assets to gotenberg and returns the pdf', function () {
    Http::fake(['pdf-internal:3000/*' => Http::response('%PDF-1.7 example', 200, ['Content-Type' => 'application/pdf'])]);
    $result = app(GotenbergPdf::class)->render('<html><body>Hallo</body></html>', ['style.css' => 'body { color: black; }']);
    expect($result)->toBe('%PDF-1.7 example');
    Http::assertSent(fn (Request $request) => $request->url() === 'http://pdf-internal:3000/forms/chromium/convert/html'
        && $request->hasHeader('Authorization', 'Basic '.base64_encode('test-user:test-password')));
});

test('rejects invalid responses and unsafe asset names', function () {
    Http::fake(['pdf-internal:3000/*' => Http::response('not a pdf')]);
    expect(fn () => app(GotenbergPdf::class)->render('<p>Hallo</p>'))->toThrow(RuntimeException::class);
    expect(fn () => app(GotenbergPdf::class)->render('<p>Hallo</p>', ['../secrets' => 'x']))->toThrow(InvalidArgumentException::class);
});

test('does not silently accept renderer failures or missing credentials', function () {
    Http::fake(['pdf-internal:3000/*' => Http::response('unavailable', 503)]);
    expect(fn () => app(GotenbergPdf::class)->render('<p>Hallo</p>'))->toThrow(RequestException::class);
    config(['services.gotenberg.password' => null]);
    expect(fn () => app(GotenbergPdf::class)->render('<p>Hallo</p>'))->toThrow(RuntimeException::class);
});

test('only users who can view the article may export its pdf', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $owner = User::factory()->create();
    $stranger = User::factory()->create();
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Änderung', 'created_by' => $owner->id, 'updated_by' => $owner->id]);
    Http::fake(['pdf-internal:3000/*' => Http::response('%PDF-1.7 example')]);
    $route = route('articles.pdf', [$workspace, $article]);
    $this->postJson($route, ['html' => '<p>Hallo</p>'])->assertUnauthorized();
    $this->actingAs($stranger)->postJson($route, ['html' => '<p>Hallo</p>'])->assertForbidden();
    Http::assertNothingSent();
    $this->actingAs($owner)->postJson($route, ['html' => '<p>Hallo</p>'])
        ->assertOk()->assertHeader('Content-Type', 'application/pdf')->assertHeader('Cache-Control', 'no-store, private');
    Http::assertSentCount(1);
});
