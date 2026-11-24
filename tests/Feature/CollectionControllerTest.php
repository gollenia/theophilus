<?php

use App\Models\User;
use App\Models\Workspace;

test('an editor creates a collection with its default view and navigation node', function () {
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Theologie', 'slug' => 'theologie']);
    $workspace->members()->attach($editor, ['role' => 'editor']);

    $this->actingAs($editor)->post(route('collections.store', $workspace), ['name' => 'Projekte'])
        ->assertRedirect();

    $this->assertDatabaseHas('collections', ['workspace_id' => $workspace->id, 'name' => 'Projekte']);
    $this->assertDatabaseHas('views', ['workspace_id' => $workspace->id, 'name' => 'Alle Einträge', 'presentation_type' => 'table']);
    $this->assertDatabaseHas('navigation_nodes', ['workspace_id' => $workspace->id, 'navigable_type' => 'App\\Models\\Collection']);
});
