<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\User;
use Illuminate\Support\Facades\Notification;

test('renders the profile page for an authenticated user', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('profile.edit'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('profile/edit')
            ->where('auth.user.name', $user->name)
            ->where('auth.user.email', $user->email));
});

test('redirects guests from the profile page to login', function () {
    $this->get(route('profile.edit'))
        ->assertRedirect(route('login'));
});

test('profile changes save optional personal names and preserve them for older clients', function () {
    $user = User::factory()->create(['name' => 'Anzeigename']);
    $url = route('user-profile-information.update');
    $this->actingAs($user)->putJson($url, ['name' => 'Anzeigename', 'first_name' => 'Anna Maria', 'last_name' => 'Beispiel', 'email' => $user->email])->assertSuccessful();
    expect($user->fresh()->name)->toBe('Anzeigename')->and($user->fresh()->first_name)->toBe('Anna Maria')->and($user->fresh()->last_name)->toBe('Beispiel');
    $this->putJson($url, ['name' => 'Anderer Anzeigename', 'email' => $user->email])->assertSuccessful();
    expect($user->fresh()->first_name)->toBe('Anna Maria')->and($user->fresh()->last_name)->toBe('Beispiel');
    $this->putJson($url, ['name' => 'Anderer Anzeigename', 'first_name' => null, 'last_name' => null, 'email' => $user->email])->assertSuccessful();
    expect($user->fresh()->first_name)->toBeNull()->and($user->fresh()->last_name)->toBeNull();
    $this->putJson($url, ['name' => 'Anderer Anzeigename', 'first_name' => str_repeat('a', 256), 'email' => $user->email])->assertUnprocessable()->assertJsonValidationErrors('first_name');
});

test('email verification changes retain submitted personal names', function () {
    Notification::fake();
    $user = User::factory()->create();
    $this->actingAs($user)->putJson(route('user-profile-information.update'), ['name' => $user->name, 'first_name' => 'Anna', 'last_name' => 'Beispiel', 'email' => 'new@example.com'])->assertSuccessful();
    expect($user->fresh()->first_name)->toBe('Anna')->and($user->fresh()->last_name)->toBe('Beispiel')->and($user->fresh()->email_verified_at)->toBeNull();
});

test('profile settings can be loaded as an inertia response without changing the current page', function () {
    $user = User::factory()->create();
    $passkey = $user->passkeys()->create(['name' => 'Mein Laptop', 'credential_id' => 'dialog-credential', 'credential' => []]);

    $version = app(HandleInertiaRequests::class)->version(request()) ?? '';

    $this->actingAs($user)->withHeaders(['X-Inertia' => 'true', 'X-Inertia-Version' => $version])->get(route('profile.edit'))
        ->assertOk()
        ->assertHeader('X-Inertia', 'true')
        ->assertJsonPath('component', 'profile/edit')
        ->assertJsonPath('props.passkeys.0.id', $passkey->id)
        ->assertJsonPath('props.passkeys.0.name', 'Mein Laptop');
});

test('shows only the current users passkeys without credential data', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();
    $passkey = $user->passkeys()->create(['name' => 'Mein Laptop', 'credential_id' => 'own-credential', 'credential' => []]);
    $other->passkeys()->create(['name' => 'Anderes Gerät', 'credential_id' => 'other-credential', 'credential' => []]);

    $this->actingAs($user)->get(route('profile.edit'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('passkeys', 1)
            ->where('passkeys.0.id', $passkey->id)
            ->where('passkeys.0.name', 'Mein Laptop')
            ->missing('passkeys.0.credential')
            ->missing('passkeys.0.credential_id'));
});

test('requires a valid registration payload without password confirmation', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->postJson(route('passkey.store'), [])
        ->assertUnprocessable();
});

test('allows a user to begin passkey registration after confirming their password', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->withSession(['auth.password_confirmed_at' => time()])
        ->getJson(route('passkey.registration-options'))
        ->assertOk()
        ->assertJsonStructure(['options' => ['challenge', 'user']]);
});

test('a user cannot remove another users passkey', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();
    $passkey = $other->passkeys()->create(['name' => 'Anderes Gerät', 'credential_id' => 'other-credential', 'credential' => []]);

    $this->actingAs($user)->withSession(['auth.password_confirmed_at' => time()])
        ->delete(route('passkey.destroy', $passkey))
        ->assertForbidden();

    $this->assertModelExists($passkey);
});
