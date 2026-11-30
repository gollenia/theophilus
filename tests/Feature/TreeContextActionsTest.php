<?php

use App\Models\Article;
use App\Models\Collection;
use App\Models\User;
use App\Models\Workspace;

function treeActionFixture(string $role = 'owner'): array
{
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($user, ['role' => $role]);
    $collection = $workspace->collections()->create(['name' => 'Alt']);
    $node = $workspace->navigationNodes()->create(['navigable_type' => Collection::class, 'navigable_id' => $collection->id]);

    return [$user, $workspace, $collection, $node];
}

test('editors can rename a collection and invalid names are rejected', function () {
    [$user, $workspace, $collection] = treeActionFixture('editor');
    $this->actingAs($user)->patch(route('collections.update', [$workspace, $collection]), ['name' => 'Neu'])->assertRedirect();
    expect($collection->fresh()->name)->toBe('Neu');
    $this->actingAs($user)->patchJson(route('collections.update', [$workspace, $collection]), ['name' => ''])->assertUnprocessable()->assertJsonValidationErrors('name');
});

test('owners delete collections and their properties while soft deleting entries', function () {
    [$user, $workspace, $collection, $node] = treeActionFixture();
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $property = $collection->properties()->create(['name' => 'Zahl', 'key' => 'zahl', 'type' => 'number']);
    $article->propertyValues()->forceCreate(['property_id' => $property->id, 'value_number' => 3]);
    $this->actingAs($user)->delete(route('collections.destroy', [$workspace, $collection]))->assertRedirect(route('workspaces.show', $workspace));
    $this->assertDatabaseMissing('collections', ['id' => $collection->id]);
    $this->assertDatabaseMissing('navigation_nodes', ['id' => $node->id]);
    $this->assertDatabaseMissing('property_values', ['property_id' => $property->id]);
    $this->assertSoftDeleted($article);
    expect($article->fresh()->collection_id)->toBeNull();
});

test('editors and viewers cannot delete a collection', function (string $role) {
    [$user, $workspace, $collection] = treeActionFixture($role);
    $this->actingAs($user)->delete(route('collections.destroy', [$workspace, $collection]))->assertForbidden();
    $this->assertDatabaseHas('collections', ['id' => $collection->id]);
})->with(['editor', 'viewer']);

test('viewers cannot rename collections', function () {
    [$user, $workspace, $collection] = treeActionFixture('viewer');
    $this->actingAs($user)->patch(route('collections.update', [$workspace, $collection]), ['name' => 'Neu'])->assertForbidden();
    expect($collection->fresh()->name)->toBe('Alt');
});

test('deleting a parent page leaves children in the tree', function () {
    [$user, $workspace, $collection, $childNode] = treeActionFixture();
    $parent = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Parent']);
    $parentNode = $workspace->navigationNodes()->create(['navigable_type' => Article::class, 'navigable_id' => $parent->id]);
    $childNode->update(['parent_id' => $parentNode->id]);
    $this->actingAs($user)->delete(route('articles.destroy', [$workspace, $parent]))->assertRedirect();
    expect($childNode->fresh()->parent_id)->toBeNull();
    $this->assertDatabaseHas('collections', ['id' => $collection->id]);
});

test('rejects collection actions from another workspace or user', function () {
    [$user, $workspace, $collection] = treeActionFixture();
    $other = Workspace::query()->create(['name' => 'Andere', 'slug' => 'andere']);
    $this->actingAs($user)->patch(route('collections.update', [$other, $collection]), ['name' => 'Neu'])->assertNotFound();
    $this->actingAs(User::factory()->create())->delete(route('collections.destroy', [$workspace, $collection]))->assertForbidden();
    $this->assertDatabaseHas('collections', ['id' => $collection->id]);
});
