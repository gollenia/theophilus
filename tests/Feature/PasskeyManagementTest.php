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
