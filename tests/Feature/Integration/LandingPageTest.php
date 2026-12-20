<?php

use App\Models\User;

test('the application entry redirects guests to the protected workspaces', function (): void {
    $this->get(route('home'))->assertRedirect('/workspaces');
    $this->get(route('workspaces.index'))->assertRedirect(route('login'));
});

test('the application entry redirects signed-in users to their workspaces', function (): void {
    $user = User::factory()->create();
    $this->actingAs($user)->get(route('home'))->assertRedirect('/workspaces');
    $this->get(route('workspaces.index'))->assertOk();
});
