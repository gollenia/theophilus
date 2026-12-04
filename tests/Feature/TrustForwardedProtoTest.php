<?php

use Illuminate\Support\Facades\Route;

beforeEach(function () {
    Route::get('/proxy-test', fn () => response()->json([
        'secure' => request()->isSecure(),
        'ip' => request()->ip(),
        'host' => request()->getHost(),
    ]));
});

test('trusts only the forwarded protocol when enabled', function () {
    config(['app.trust_forwarded_proto' => true]);

    $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.10'])
        ->withHeaders(['X-Forwarded-Proto' => 'https', 'X-Forwarded-For' => '198.51.100.9', 'X-Forwarded-Host' => 'other.example'])
        ->getJson('/proxy-test')
        ->assertOk()->assertJsonPath('secure', true)->assertJsonPath('ip', '203.0.113.10')->assertJsonMissing(['host' => 'other.example']);
});

test('does not trust forwarded protocol by default', function () {
    config(['app.trust_forwarded_proto' => false]);

    $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.10'])
        ->withHeaders(['X-Forwarded-Proto' => 'https'])
        ->getJson('/proxy-test')->assertOk()->assertJsonPath('secure', false);
});
