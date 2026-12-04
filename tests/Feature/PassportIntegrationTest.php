<?php

use App\Http\Middleware\EnsureUserIsActive;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use Laravel\Passport\ClientRepository;
use Laravel\Passport\Passport;

beforeEach(function () {
    static $privateKey;
    static $publicKey;
    if (! $privateKey) {
        $key = openssl_pkey_new(['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
        openssl_pkey_export($key, $privateKey);
        $publicKey = openssl_pkey_get_details($key)['key'];
    }
    config(['passport.private_key' => $privateKey, 'passport.public_key' => $publicKey]);
});

test('the existing Sanctum token API continues to work', function () {
    $user = User::factory()->create();
    $token = $user->createToken('existing')->plainTextToken;

    $this->withToken($token)->getJson('/api/user')->assertOk()->assertJsonPath('id', $user->id);
});

test('a public OAuth client can authorize with PKCE and access its own user', function () {
    Route::middleware(['auth:api', EnsureUserIsActive::class])->get('/passport-test-user', fn () => response()->json([
        'id' => request()->user()->id,
        'workspaces' => request()->user()->workspaces()->pluck('workspaces.id'),
    ]));
    $user = User::factory()->create();
    User::factory()->create();
    $client = app(ClientRepository::class)->createAuthorizationCodeGrantClient('Test OAuth', ['https://client.example/callback'], false);
    $verifier = str_repeat('v', 64);
    $challenge = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');
    $parameters = [
        'client_id' => $client->id, 'redirect_uri' => 'https://client.example/callback',
        'response_type' => 'code', 'scope' => 'documents:read', 'state' => 'test-state',
        'code_challenge' => $challenge, 'code_challenge_method' => 'S256',
    ];

    $this->actingAs($user)->get(route('passport.authorizations.authorize', $parameters))
        ->assertOk()->assertSee('Test OAuth')->assertSee('Dokumente und Workspaces lesen');
    $response = $this->post(route('passport.authorizations.approve'), [
        'state' => 'test-state', 'client_id' => $client->id, 'auth_token' => session('authToken'),
    ])->assertRedirect();
    parse_str(parse_url($response->headers->get('Location'), PHP_URL_QUERY), $query);
    expect($query['state'])->toBe('test-state');

    $tokenResponse = $this->postJson(route('passport.token'), [
        'grant_type' => 'authorization_code', 'client_id' => $client->id, 'redirect_uri' => 'https://client.example/callback',
        'code_verifier' => $verifier, 'code' => $query['code'],
    ])->assertOk()->assertJsonStructure(['access_token', 'refresh_token']);
    $token = $tokenResponse->json('access_token');
    $refreshToken = $tokenResponse->json('refresh_token');
    $this->app['auth']->forgetGuards();
    $this->withToken($token)->getJson('/passport-test-user')->assertOk()
        ->assertJsonPath('id', $user->id)
        ->assertJsonCount(1, 'workspaces')
        ->assertJsonPath('workspaces.0', $user->workspaces()->firstOrFail()->id);

    $user->forceFill(['is_active' => false])->save();
    $this->app['auth']->forgetGuards();
    $this->withToken($token)->getJson('/passport-test-user')->assertForbidden();
    $user->forceFill(['is_active' => true])->save();

    $admin = User::factory()->create();
    $admin->forceFill(['is_admin' => true])->save();
    $this->actingAs($admin)->patch(route('administration.users.update', $user), ['is_admin' => false, 'is_active' => false])->assertRedirect();
    $this->app['auth']->forgetGuards();
    $this->withToken($token)->getJson('/passport-test-user')->assertUnauthorized();
    $this->postJson(route('passport.token'), [
        'grant_type' => 'refresh_token', 'client_id' => $client->id, 'refresh_token' => $refreshToken,
    ])->assertBadRequest();
});

test('deactivating an account revokes Passport access tokens, refresh tokens and authorization codes', function () {
    $admin = User::factory()->create();
    $admin->forceFill(['is_admin' => true])->save();
    $user = User::factory()->create();
    $client = app(ClientRepository::class)->createAuthorizationCodeGrantClient('Client', ['https://client.example/callback'], false);
    DB::table('oauth_access_tokens')->insert(['id' => 'access-token', 'user_id' => $user->id, 'client_id' => $client->id, 'revoked' => false]);
    DB::table('oauth_refresh_tokens')->insert(['id' => 'refresh-token', 'access_token_id' => 'access-token', 'revoked' => false]);
    DB::table('oauth_auth_codes')->insert(['id' => 'auth-code', 'user_id' => $user->id, 'client_id' => $client->id, 'revoked' => false]);
    $sanctumToken = $user->createToken('sanctum');

    $this->actingAs($admin)->patch(route('administration.users.update', $user), ['is_admin' => false, 'is_active' => false])->assertRedirect();
    $this->assertDatabaseHas('oauth_access_tokens', ['id' => 'access-token', 'revoked' => true]);
    $this->assertDatabaseHas('oauth_refresh_tokens', ['id' => 'refresh-token', 'revoked' => true]);
    $this->assertDatabaseHas('oauth_auth_codes', ['id' => 'auth-code', 'revoked' => true]);
    $this->assertDatabaseMissing('personal_access_tokens', ['id' => $sanctumToken->accessToken->id]);
});

test('a user can reject a client authorization request', function () {
    $user = User::factory()->create();
    $client = app(ClientRepository::class)->createAuthorizationCodeGrantClient('<script>alert(1)</script>', ['https://client.example/callback'], false);
    $challenge = rtrim(strtr(base64_encode(hash('sha256', str_repeat('v', 64), true)), '+/', '-_'), '=');

    $this->actingAs($user)->get(route('passport.authorizations.authorize', [
        'client_id' => $client->id, 'redirect_uri' => 'https://client.example/callback',
        'response_type' => 'code', 'scope' => 'documents:read', 'state' => 'test-state',
        'code_challenge' => $challenge, 'code_challenge_method' => 'S256',
    ]))->assertOk()->assertSee('&lt;script&gt;', false)->assertDontSee('<script>alert(1)</script>', false);

    $response = $this->delete(route('passport.authorizations.deny'), [
        'state' => 'test-state', 'client_id' => $client->id, 'auth_token' => session('authToken'),
    ])->assertRedirect();
    parse_str(parse_url($response->headers->get('Location'), PHP_URL_QUERY), $query);
    expect($query['error'])->toBe('access_denied')->and($query['state'])->toBe('test-state');
    $this->assertDatabaseCount('oauth_auth_codes', 0);
});

test('a stolen authorization code cannot be exchanged with the wrong PKCE verifier', function () {
    $user = User::factory()->create();
    $client = app(ClientRepository::class)->createAuthorizationCodeGrantClient('Client', ['https://client.example/callback'], false);
    $challenge = rtrim(strtr(base64_encode(hash('sha256', str_repeat('v', 64), true)), '+/', '-_'), '=');
    $this->actingAs($user)->get(route('passport.authorizations.authorize', [
        'client_id' => $client->id, 'redirect_uri' => 'https://client.example/callback',
        'response_type' => 'code', 'scope' => 'documents:read', 'state' => 'test-state',
        'code_challenge' => $challenge, 'code_challenge_method' => 'S256',
    ]))->assertOk();
    $response = $this->post(route('passport.authorizations.approve'), [
        'state' => 'test-state', 'client_id' => $client->id, 'auth_token' => session('authToken'),
    ])->assertRedirect();
    parse_str(parse_url($response->headers->get('Location'), PHP_URL_QUERY), $query);

    $this->postJson(route('passport.token'), [
        'grant_type' => 'authorization_code', 'client_id' => $client->id, 'redirect_uri' => 'https://client.example/callback',
        'code_verifier' => str_repeat('x', 64), 'code' => $query['code'],
    ])->assertBadRequest();
    $this->assertDatabaseCount('oauth_access_tokens', 0);
});

test('signing keys are generated once and an incomplete pair is never overwritten', function () {
    $directory = sys_get_temp_dir().'/theophilus-passport-test-'.Str::random(16);
    File::makeDirectory($directory, 0700);
    Passport::loadKeysFrom($directory);
    config(['passport.private_key' => null, 'passport.public_key' => null]);

    try {
        $this->artisan('passport:ensure-keys')->assertSuccessful();
        $private = file_get_contents($directory.'/oauth-private.key');
        $public = file_get_contents($directory.'/oauth-public.key');
        expect($private)->not->toBeFalse()->and($public)->not->toBeFalse();
        $this->artisan('passport:ensure-keys')->assertSuccessful();
        expect(file_get_contents($directory.'/oauth-private.key'))->toBe($private);
        expect(file_get_contents($directory.'/oauth-public.key'))->toBe($public);
        unlink($directory.'/oauth-public.key');
        $this->artisan('passport:ensure-keys')->assertFailed();
        expect(file_get_contents($directory.'/oauth-private.key'))->toBe($private);
        expect(file_exists($directory.'/oauth-public.key'))->toBeFalse();
    } finally {
        Passport::loadKeysFrom(storage_path('app/private'));
        File::deleteDirectory($directory);
    }
});
