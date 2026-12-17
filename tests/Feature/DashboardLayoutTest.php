<?php

use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Str;

test('personal dashboard width is saved per user and validated', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();

    $this->actingAs($user)->putJson(route('dashboard.layout.update'), ['full_width' => true])->assertOk()->assertJsonPath('full_width', true);
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->where('dashboardFullWidth', true));
    $this->putJson(route('dashboard.layout.update'), ['full_width' => 'wide'])->assertUnprocessable();
    $this->actingAs($other)->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->where('dashboardFullWidth', false));
});

test('workspace dashboard width is shared and only editors can update it', function () {
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $outsider = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $url = route('workspaces.dashboard.layout.update', $workspace);

    $this->actingAs($outsider)->putJson($url, ['full_width' => true])->assertForbidden();
    $this->actingAs($viewer)->putJson($url, ['full_width' => true])->assertForbidden();
    $this->actingAs($editor)->putJson($url, ['full_width' => true])->assertOk()->assertJsonPath('full_width', true);
    $this->actingAs($viewer)->get(route('workspaces.show', $workspace))->assertInertia(fn ($page) => $page->where('dashboardFullWidth', true));
    $this->putJson($url, ['full_width' => false])->assertForbidden();
});

test('both dashboard types save the finer grid while rejecting invalid legacy positions', function () {
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'editor']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'text', 'x' => 25, 'y' => 1, 'w' => 30, 'h' => 16, 'grid_version' => 3];

    $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk();
    $this->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertOk();
    expect($user->fresh()->dashboard)->toBe([$widget])->and($workspace->fresh()->dashboard)->toBe([$widget]);
    $widget['grid_version'] = 2;
    $this->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertUnprocessable();
    $this->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertUnprocessable();
});
