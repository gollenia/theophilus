<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Inertia\Testing\AssertableInertia as Assert;

function formulaIntegrationFixture(): array
{
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Formeln', 'slug' => 'formeln']);
    $workspace->members()->attach($user, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Tabelle']);
    $view = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Alle', 'presentation_type' => 'table', 'query_definition' => ['sorts' => []]]);
    $property = $collection->properties()->create(['name' => 'Zahl', 'key' => 'zahl', 'type' => 'number']);
    $view->columns()->create(['property_id' => $property->id, 'position' => 0]);

    return [$user, $workspace, $collection, $view, $property];
}

test('creates and updates formulas and their dependencies atomically', function () {
    [$user, $workspace, $collection, $view, $property] = formulaIntegrationFixture();
    $second = $collection->properties()->create(['name' => 'Zweite', 'key' => 'second', 'type' => 'number']);
    $this->actingAs($user)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Summe', 'type' => 'formula', 'expression' => "prop($property->id) + 1"])->assertRedirect();
    $formula = $collection->properties()->where('type', 'formula')->sole();
    $this->assertDatabaseHas('property_formulas', ['property_id' => $formula->id, 'expression' => "prop($property->id) + 1"]);
    $this->assertDatabaseHas('property_dependencies', ['property_id' => $formula->id, 'depends_on_property_id' => $property->id, 'dependency_kind' => 'formula']);
    $this->assertDatabaseHas('view_columns', ['view_id' => $view->id, 'property_id' => $formula->id]);
    $this->actingAs($user)->patchJson(route('collections.properties.update', [$workspace, $collection, $formula]), ['name' => 'Neu', 'expression' => "prop($second->id) * 2"])->assertOk();
    $this->assertDatabaseMissing('property_dependencies', ['property_id' => $formula->id, 'depends_on_property_id' => $property->id]);
    $this->assertDatabaseHas('property_dependencies', ['property_id' => $formula->id, 'depends_on_property_id' => $second->id]);
    $this->actingAs($user)->patchJson(route('collections.properties.update', [$workspace, $collection, $formula]), ['name' => 'Fehler', 'expression' => "prop($formula->id)"])->assertUnprocessable()->assertJsonValidationErrors('expression');
    $this->assertDatabaseHas('property_formulas', ['property_id' => $formula->id, 'expression' => "prop($second->id) * 2"]);
    expect($formula->fresh()->name)->toBe('Neu');
});

test('rejects invalid and foreign references without creating a property', function () {
    [$user, $workspace, $collection] = formulaIntegrationFixture();
    $other = $workspace->collections()->create(['name' => 'Andere']);
    $foreign = $other->properties()->create(['name' => 'Fremd', 'key' => 'fremd', 'type' => 'number']);
    foreach (['1 +', "prop($foreign->id)"] as $expression) {
        $this->actingAs($user)->postJson(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Ungültig', 'type' => 'formula', 'expression' => $expression])->assertUnprocessable()->assertJsonValidationErrors('expression');
    }
    expect($collection->properties()->where('type', 'formula')->count())->toBe(0);
});

test('shows calculated values and per-cell errors and rejects direct writes and sorts', function () {
    [$user, $workspace, $collection, $view, $property] = formulaIntegrationFixture();
    $this->actingAs($user)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Ergebnis', 'type' => 'formula', 'expression' => "prop($property->id) * 2"])->assertRedirect();
    $formula = $collection->properties()->where('type', 'formula')->sole();
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'A']);
    $article->propertyValues()->forceCreate(['property_id' => $property->id, 'value_number' => 3]);
    Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'B']);
    $this->actingAs($user)->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn (Assert $page) => $page->component('collections/show')->where("entries.0.formula_results.$formula->id.value", 6)->where("entries.1.formula_results.$formula->id.error", 'Die Formel konnte für diesen Eintrag nicht berechnet werden. Prüfe die Werte und den Ausdruck.')->where('properties.1.formula.expression', "prop($property->id) * 2"));
    $this->actingAs($user)->putJson(route('collections.cells.update', [$workspace, $collection, $article, $formula]), ['revision' => 0, 'value' => 99])->assertUnprocessable();
    $this->assertDatabaseMissing('property_values', ['property_id' => $formula->id]);
    $this->actingAs($user)->putJson(route('collections.view.update', [$workspace, $collection]), ['sorts' => [['property_id' => $formula->id, 'direction' => 'asc']]])->assertUnprocessable();
});

test('prevents viewers from creating or changing formulas', function () {
    [$user, $workspace, $collection, , $property] = formulaIntegrationFixture();
    $workspace->members()->updateExistingPivot($user, ['role' => 'viewer']);
    $this->actingAs($user)->postJson(route('collections.properties.store', [$workspace, $collection]), ['name' => 'F', 'type' => 'formula', 'expression' => "prop($property->id)"])->assertForbidden();
});

test('recalculates formula values after a source cell is changed or cleared', function () {
    [$user, $workspace, $collection, , $property] = formulaIntegrationFixture();
    $this->actingAs($user)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Ergebnis', 'type' => 'formula', 'expression' => "prop($property->id) * 2"])->assertRedirect();
    $formula = $collection->properties()->where('type', 'formula')->sole();
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $cell = route('collections.cells.update', [$workspace, $collection, $article, $property]);
    $this->actingAs($user)->putJson($cell, ['revision' => 0, 'value' => 7])->assertOk();
    $this->actingAs($user)->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn (Assert $page) => $page->where("entries.0.formula_results.$formula->id.value", 14));
    $this->actingAs($user)->putJson($cell, ['revision' => 1, 'value' => 3])->assertOk();
    $this->actingAs($user)->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn (Assert $page) => $page->where("entries.0.formula_results.$formula->id.value", 6));
    $this->actingAs($user)->putJson($cell, ['revision' => 2, 'value' => null])->assertOk();
    $this->actingAs($user)->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn (Assert $page) => $page->where("entries.0.formula_results.$formula->id.value", null)->where("entries.0.formula_results.$formula->id.error", 'Die Formel konnte für diesen Eintrag nicht berechnet werden. Prüfe die Werte und den Ausdruck.'));
});

test('provides properties and calculated formulas to cards even when they are not table columns', function () {
    [$user, $workspace, $collection, $view, $property] = formulaIntegrationFixture();
    $this->actingAs($user)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Formel', 'type' => 'formula', 'expression' => "prop($property->id) * 2"])->assertRedirect();
    $formula = $collection->properties()->where('type', 'formula')->sole();
    $view->columns()->where('property_id', $formula->id)->delete();
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $article->propertyValues()->forceCreate(['property_id' => $property->id, 'value_number' => 3]);
    $this->actingAs($user)->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn (Assert $page) => $page->has('properties', 1)->has('cardProperties', 2)->where('cardProperties.1.id', $formula->id)->where("entries.0.formula_results.$formula->id.value", 6));
});

test('formula validation localizes a stable error reason without changing the field', function (string $locale, string $message) {
    [$user, $workspace, $collection] = formulaIntegrationFixture();
    $user->forceFill(['locale' => $locale])->save();
    $this->actingAs($user)->postJson(route('collections.properties.store', [$workspace, $collection]), [
        'name' => 'Formula', 'type' => 'formula', 'expression' => 'prop(1 + 1)',
    ])->assertUnprocessable()->assertJsonPath('errors.expression.0', $message);
})->with([
    ['de', 'Die Formel ist ungültig. Eigenschaften müssen mit einer festen ID angegeben werden, zum Beispiel prop(12).'],
    ['en', 'Invalid formula. Use a literal property ID, for example prop(12).'],
]);

test('cell refresh merges just the affected rows unless ordering or membership requires a full refresh', function () {
    [$user, $workspace, $collection, $view, $property] = formulaIntegrationFixture();
    $this->actingAs($user)->post(route('collections.properties.store', [$workspace, $collection]), [
        'name' => 'Double', 'type' => 'formula', 'expression' => "prop($property->id) * 2",
    ])->assertRedirect();
    $formula = $collection->properties()->where('type', 'formula')->sole();
    $rows = [];
    foreach ([4, 0, 7] as $number) {
        $row = $collection->articles()->forceCreate(['workspace_id' => $workspace->id, 'title' => (string) $number]);
        $row->propertyValues()->forceCreate(['property_id' => $property->id, 'value_number' => $number]);
        $rows[] = $row->id;
    }
    $url = route('collections.show', [$workspace, $collection]);
    $this->withHeaders([
        'X-Inertia' => 'true',
        'X-Inertia-Version' => app(HandleInertiaRequests::class)->version(request()) ?? '',
        'X-Inertia-Partial-Component' => 'collections/show',
        'X-Inertia-Partial-Data' => 'entries',
    ]);
    $cells = ["$rows[1]:$property->id", "$rows[2]:$property->id"];
    $response = $this->get($url, ['X-Collection-Cells' => implode(',', [...$cells, $cells[0]])])->assertOk()
        ->assertJsonPath('matchPropsOn', ['entries.id'])
        ->assertJsonPath('mergeProps', ['entries'])
        ->assertJsonCount(2, 'props.entries');
    $values = collect($response->json('props.entries'))->keyBy('id');
    expect($values[$rows[1]]['formula_results'][$formula->id]['value'])->toBe(0)
        ->and($values[$rows[2]]['formula_results'][$formula->id]['value'])->toBe(14);

    $this->get($url, ['X-Collection-Cells' => "999999:$property->id"])->assertOk()
        ->assertJsonCount(3, 'props.entries')->assertJsonMissingPath('mergeProps');
    $view->update(['query_definition' => ['sorts' => [['property_id' => $property->id, 'direction' => 'desc']]]]);
    $this->get($url, ['X-Collection-Cells' => $cells[0]])->assertOk()
        ->assertJsonCount(3, 'props.entries')->assertJsonMissingPath('mergeProps')
        ->assertJsonPath('props.entries.0.id', $rows[2]);
});

test('exports checked preview instructions only for supported table formulas', function () {
    [$user, $workspace, $collection, , $property] = formulaIntegrationFixture();
    $id = $property->id;
    $this->actingAs($user);
    foreach (["has_value($id) ? avg(prop($id) * 2, 4) : 0", "prop($id) % 3"] as $index => $expression) {
        $this->post(route('collections.properties.store', [$workspace, $collection]), [
            'name' => "Formula $index", 'type' => 'formula', 'expression' => $expression,
        ])->assertRedirect();
    }
    $this->get(route('collections.show', [$workspace, $collection]))->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('properties.1.formula.preview.inputs', [$id])
            ->where('properties.1.formula.preview.instructions', [
                'if', ['has_value', $id, 'number'], ['avg', ['*', ['prop', $id, 'number'], 2], 4], 0,
            ])
            ->missing('properties.2.formula.preview'));
});

test('view settings and schema reloads skip all collection rows', function (string $only) {
    [$user, $workspace, $collection] = formulaIntegrationFixture();
    $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Calendar', 'presentation_type' => 'calendar']);
    Article::forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Expensive']);
    $this->actingAs($user);
    DB::flushQueryLog();
    DB::enableQueryLog();
    try {
        $response = $this->get(route('collections.show', [$workspace, $collection]), [
            'X-Inertia' => 'true',
            'X-Inertia-Version' => app(HandleInertiaRequests::class)->version(request()) ?? '',
            'X-Inertia-Partial-Component' => 'collections/show',
            'X-Inertia-Partial-Data' => $only,
        ]);
        $queries = DB::getQueryLog();
    } finally {
        DB::disableQueryLog();
    }
    $response->assertOk()->assertJsonMissingPath('props.entries')->assertJsonStructure(['props' => explode(',', $only)]);
    foreach ($queries as $query) {
        expect($query['query'])->not->toMatch('/from ["`]?((property_values)|(articles))["`]?\s/i');
    }
})->with(['calendarView', 'mapView,ganttView,boardView', 'properties,view,cardProperties,formulaProperties,catalogs']);
