<?php

use App\Models\User;

test('an authenticated user can start passkey registration without password confirmation', function () {
    $this->actingAs(User::factory()->create())
        ->getJson(route('passkey.registration-options'))
        ->assertOk()
        ->assertJsonStructure(['options']);
});

test('passkey registration requires an authenticated user', function () {
    $this->getJson(route('passkey.registration-options'))->assertUnauthorized();
});

test('a user can correct the name of their passkey', function () {
    $user = User::factory()->create();
    $passkey = $user->passkeys()->create(['name' => $user->email, 'credential_id' => 'rename-own', 'credential' => []]);

    $this->actingAs($user)->patch(route('profile.passkeys.name.update', $passkey->id), ['name' => 'Mein Laptop'])
        ->assertRedirect();

    expect($passkey->fresh()->name)->toBe('Mein Laptop');
    $this->actingAs($user)->get(route('profile.edit'))
        ->assertInertia(fn ($page) => $page->where('passkeys.0.name', 'Mein Laptop'));
});

test('users cannot rename someone elses passkey', function () {
    $owner = User::factory()->create();
    $passkey = $owner->passkeys()->create(['name' => 'Mein Laptop', 'credential_id' => 'rename-other', 'credential' => []]);

    $this->actingAs(User::factory()->create())
        ->patch(route('profile.passkeys.name.update', $passkey->id), ['name' => 'Geändert'])
        ->assertNotFound();

    expect($passkey->fresh()->name)->toBe('Mein Laptop');
});

test('a passkey name is required and limited to 255 characters', function () {
    $user = User::factory()->create();
    $passkey = $user->passkeys()->create(['name' => 'Mein Laptop', 'credential_id' => 'rename-validation', 'credential' => []]);

    $this->actingAs($user)->patch(route('profile.passkeys.name.update', $passkey->id), ['name' => ''])
        ->assertSessionHasErrors('name');
    $this->actingAs($user)->patch(route('profile.passkeys.name.update', $passkey->id), ['name' => str_repeat('a', 256)])
        ->assertSessionHasErrors('name');

    expect($passkey->fresh()->name)->toBe('Mein Laptop');
});

test('guests cannot rename passkeys', function () {
    $this->patch(route('profile.passkeys.name.update', 1), ['name' => 'Mein Laptop'])
        ->assertRedirect(route('login'));
});
