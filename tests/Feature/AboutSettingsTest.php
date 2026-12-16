<?php

use App\Models\User;

it('requires authentication to show the about page', function () {
    $this->get(route('settings.about'))->assertRedirect(route('login'));
});

it('shows the installed version and the current users workspaces', function () {
    config(['app.version' => 'v1.2.1']);
    $user = User::factory()->create();
    $workspace = $user->workspaces()->firstOrFail();
    $other = User::factory()->create()->workspaces()->firstOrFail();

    $this->actingAs($user)->get(route('settings.about'))
        ->assertOk()->assertInertia(fn ($page) => $page->component('profile/about')
        ->where('appVersion', 'v1.2.1')->has('workspaces', 1)
        ->where('workspaces.0.id', $workspace->id)->where('workspaces.0.role', 'owner'));
    expect($workspace->id)->not->toBe($other->id);
});

it('marks a build without version metadata as a development version', function () {
    config(['app.version' => null]);
    $this->actingAs(User::factory()->create())->get(route('settings.about'))
        ->assertOk()->assertInertia(fn ($page) => $page->component('profile/about')->where('appVersion', null));
});
