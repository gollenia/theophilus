<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('the landing page is public and the application remains protected', function (): void {
    $this->get(route('home'))->assertOk()->assertInertia(fn (Assert $page) => $page->component('landing')->where('auth.user', null));
    $this->get(route('workspaces.index'))->assertRedirect(route('login'));
});

test('signed-in users can visit the landing page and open their workspaces', function (): void {
    $user = User::factory()->create();
    $this->actingAs($user)->get(route('home'))->assertOk()->assertInertia(fn (Assert $page) => $page->component('landing')->where('auth.user.id', $user->id));
    $this->get(route('workspaces.index'))->assertOk();
});
