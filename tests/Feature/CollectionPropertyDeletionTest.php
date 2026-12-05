<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Inertia\Testing\AssertableInertia as Assert;

function propertyDeletionFixture(string $role = 'editor'): array
{
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($user, ['role' => $role]);
    $collection = $workspace->collections()->create(['name' => 'Test']);
    $view = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Alle', 'presentation_type' => 'table', 'query_definition' => ['sorts' => []]]);
    $property = $collection->properties()->create(['name' => 'Zahl', 'key' => 'zahl', 'type' => 'number']);
    $view->columns()->create(['property_id' => $property->id, 'position' => 0]);

    return [$user, $workspace, $collection, $property, $view];
}

test('deletes a property and values while retaining and warning about dependent formulas', function () {
    [$user, $workspace, $collection, $property, $view] = propertyDeletionFixture();
    $this->actingAs($user)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Formel', 'type' => 'formula', 'expression' => "prop($property->id) * 2"])->assertRedirect();
    $formula = $collection->properties()->where('type', 'formula')->sole();
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Test']);
    $article->propertyValues()->forceCreate(['property_id' => $property->id, 'value_number' => 4]);
    $view->update(['query_definition' => ['sorts' => [['property_id' => $property->id, 'direction' => 'asc']], 'other' => 'keep']]);
    $this->actingAs($user)->getJson(route('collections.properties.deletion', [$workspace, $collection, $property]))->assertOk()->assertJsonPath('formulas.0.id', $formula->id)->assertJsonPath('formulas.0.name', 'Formel');
    $this->actingAs($user)->deleteJson(route('collections.properties.destroy', [$workspace, $collection, $property]), ['formula_ids' => [$formula->id]])->assertOk();
    $this->assertDatabaseMissing('properties', ['id' => $property->id]);
    $this->assertDatabaseMissing('property_values', ['property_id' => $property->id]);
    $this->assertDatabaseMissing('view_columns', ['property_id' => $property->id]);
    $this->assertDatabaseHas('property_formulas', ['property_id' => $formula->id]);
    expect($view->fresh()->query_definition)->toBe(['sorts' => [], 'other' => 'keep']);
    $this->actingAs($user)->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn (Assert $page) => $page->where("entries.0.formula_results.$formula->id.value", null));
});

test('requires renewed confirmation when the dependencies have changed', function () {
    [$user, $workspace, $collection, $property] = propertyDeletionFixture();
    $this->actingAs($user)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Formel', 'type' => 'formula', 'expression' => "prop($property->id)"])->assertRedirect();
    $this->actingAs($user)->deleteJson(route('collections.properties.destroy', [$workspace, $collection, $property]), ['formula_ids' => []])->assertStatus(409);
    $this->assertDatabaseHas('properties', ['id' => $property->id]);
});

test('deletes a property without dependencies', function () {
    [$user, $workspace, $collection, $property] = propertyDeletionFixture();
    $this->actingAs($user)->getJson(route('collections.properties.deletion', [$workspace, $collection, $property]))->assertOk()->assertJsonCount(0, 'formulas');
    $this->actingAs($user)->deleteJson(route('collections.properties.destroy', [$workspace, $collection, $property]), ['formula_ids' => []])->assertOk();
    $this->assertDatabaseMissing('properties', ['id' => $property->id]);
});

test('does not delete a property when a view has invalid sorts', function () {
    [$user, $workspace, $collection, $property, $view] = propertyDeletionFixture();
    $view->update(['query_definition' => ['sorts' => 'invalid']]);

    $this->actingAs($user)->deleteJson(route('collections.properties.destroy', [$workspace, $collection, $property]), ['formula_ids' => []])->assertServerError();

    $this->assertDatabaseHas('properties', ['id' => $property->id]);
    expect($view->fresh()->query_definition)->toBe(['sorts' => 'invalid']);
});

test('viewers and outsiders cannot inspect or delete properties', function (bool $outsider) {
    [$user, $workspace, $collection, $property] = propertyDeletionFixture('viewer');
    if ($outsider) {
        $user = User::factory()->create();
    }
    $this->actingAs($user)->getJson(route('collections.properties.deletion', [$workspace, $collection, $property]))->assertForbidden();
    $this->actingAs($user)->deleteJson(route('collections.properties.destroy', [$workspace, $collection, $property]), ['formula_ids' => []])->assertForbidden();
    $this->assertDatabaseHas('properties', ['id' => $property->id]);
})->with([false, true]);

test('rejects a property from another collection', function () {
    [$user, $workspace, $collection, $property] = propertyDeletionFixture();
    $other = $workspace->collections()->create(['name' => 'Andere']);
    $this->actingAs($user)->deleteJson(route('collections.properties.destroy', [$workspace, $other, $property]), ['formula_ids' => []])->assertNotFound();
    $this->assertDatabaseHas('properties', ['id' => $property->id]);
});
