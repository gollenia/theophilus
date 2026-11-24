<?php

use App\Models\User;
use App\Models\Workspace;

test('allows an owner to set an emoji icon on a workspace', function () {
    $owner = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Kochen', 'slug' => 'kochen']);
    $workspace->members()->attach($owner, ['role' => 'owner']);

    $this->actingAs($owner)
        ->put(route('workspaces.icon.update', $workspace), ['icon_type' => 'emoji', 'icon' => '🍝'])
        ->assertRedirect();

    $this->assertDatabaseHas('workspaces', ['id' => $workspace->id, 'icon_type' => 'emoji', 'icon' => '🍝']);
});

test('forbids an editor from changing a workspace icon', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Kochen', 'slug' => 'kochen']);
    $workspace->members()->attach($editor, ['role' => 'editor']);

    $this->actingAs($editor)
        ->put(route('workspaces.icon.update', $workspace), ['icon_type' => 'emoji', 'icon' => '🍝'])
        ->assertForbidden();

    $this->assertDatabaseHas('workspaces', ['id' => $workspace->id, 'icon' => null]);
});
