<?php

use App\Models\User;

test('creates a workspace with the creator as owner', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->post(route('workspaces.store'), ['name' => 'Kochen'])
        ->assertRedirect('/workspaces/kochen');

    $this->assertDatabaseHas('workspaces', ['name' => 'Kochen', 'slug' => 'kochen']);
    $this->assertDatabaseHas('workspace_user', ['user_id' => $user->id, 'role' => 'owner']);
});
