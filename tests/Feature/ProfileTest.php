<?php

use App\Models\User;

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
