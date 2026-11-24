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
