<?php

use App\Actions\SortCollectionEntries;
use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use App\Services\CollectionChartData;
use App\Services\FormulaService;

beforeEach(function () {
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Team', 'slug' => 'team']);
    $workspace->members()->attach($user, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Training']);
    $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'All', 'presentation_type' => 'table', 'query_definition' => ['sorts' => []]]);
    $this->collection = $collection;
    $this->article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'A']);
    $this->store = route('collections.properties.store', [$workspace, $collection]);
    $this->fields = [
        ['key' => 'weight', 'label' => 'Gewicht', 'type' => 'number'],
        ['key' => 'reps', 'label' => 'Wiederholungen', 'type' => 'number'],
        ['key' => 'note', 'label' => 'Notiz', 'type' => 'text'],
        ['key' => 'done', 'label' => 'Erledigt', 'type' => 'boolean'],
        ['key' => 'day', 'label' => 'Tag', 'type' => 'date'],
        ['key' => 'side', 'label' => 'Seite', 'type' => 'select', 'options' => ['L', 'R']],
    ];
    $this->actingAs($user)->postJson($this->store, ['name' => 'Sets', 'type' => 'repeater', 'options' => [], 'fields' => $this->fields])->assertRedirect();
    $property = $collection->properties()->sole();
    $this->id = $property->id;
    $this->cell = route('collections.cells.update', [$workspace, $collection, $this->article, $property]);
    $this->edit = route('collections.properties.update', [$workspace, $collection, $property]);
});

test('rows retain types and order and respect revisions, schema changes and clearing', function () {
    $rows = [['weight' => 0, 'note' => 'A', 'done' => false, 'day' => '2028-02-29', 'side' => 'L'], ['weight' => 2.5]];
    $this->putJson($this->cell, ['revision' => 0, 'value' => $rows])->assertOk();
    $this->putJson($this->cell, ['revision' => 0, 'value' => []])->assertConflict();
    $result = $this->putJson($this->cell, ['revision' => 1, 'value' => array_reverse($rows)])->assertOk();
    expect(json_decode($result->json('value_text'), true))->toBe(array_reverse($rows));
    $fields = $this->fields;
    $fields[0]['label'] = 'kg';
    $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => $fields])->assertOk();
    $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => array_slice($fields, 1)])->assertUnprocessable();
    $this->putJson($this->cell, ['revision' => 2, 'value' => []])->assertOk()->assertJsonPath('value_text', null);
    $this->actingAs(User::factory()->create())->putJson($this->cell, ['revision' => 3, 'value' => $rows])->assertForbidden();
});

test('invalid field definitions and nested or untyped data cannot be saved', function () {
    foreach (['collection', 'repeater', 'relation', 'formula', 'select'] as $type) {
        $this->postJson($this->store, ['type' => 'repeater', 'name' => 'Invalid', 'fields' => [['type' => $type, 'key' => 'a', 'label' => 'A']]])->assertUnprocessable();
    }
    foreach ([['note' => ['bad']], ['other' => 4], ['day' => '2025-02-29'], ['side' => 'Z'], ['weight' => '12'], ['done' => 1], []] as $row) {
        $this->putJson($this->cell, ['revision' => 0, 'value' => [$row]])->assertUnprocessable();
    }
    expect($this->article->propertyValues()->count())->toBe(0);
});

test('row arithmetic aggregates, chart values, dependencies and copy remapping use stable keys', function () {
    $id = $this->id;
    $rows = [['weight' => 100, 'reps' => 12], ['weight' => 110, 'reps' => 10], ['weight' => 110, 'reps' => 8]];
    $this->putJson($this->cell, ['revision' => 0, 'value' => $rows])->assertOk();
    $service = app(FormulaService::class);
    $expr = "row_sum($id, \"weight * reps\")";
    foreach ([$expr => 3180, "row_max($id, 'weight')" => 110, "row_min($id, 'reps')" => 8, "row_sum($id, 'reps')" => 30, "row_count($id)" => 3, "row_avg($id, 'reps')" => 10] as $formula => $expected) {
        expect($service->evaluate($formula, $this->collection, $this->article))->toEqual($expected);
    }
    expect($service->remapReferences($expr, [$id => 88]))->toContain('row_sum(88,');
    $this->postJson($this->store, ['type' => 'formula', 'name' => 'Max', 'expression' => "row_max($id, 'weight')"])->assertRedirect();
    $formula = $this->collection->properties()->where('type', 'formula')->sole();
    $this->assertDatabaseHas('property_dependencies', ['property_id' => $formula->id, 'depends_on_property_id' => $id]);
    $chart = app(CollectionChartData::class)->forCollection($this->collection);
    expect($chart['entries']->first()->formula_results[$formula->id]['value'])->toEqual(110);
    $this->putJson($this->cell, ['revision' => 1, 'value' => []])->assertOk();
    $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => array_slice($this->fields, 1)])->assertUnprocessable();
    foreach (["prop($id)", "row_sum($id, 'note')", "row_sum($id, 'weight.missing')", "row_sum($id, 'max(weight, reps)')", "row_count($id, 1)"] as $expression) {
        $this->postJson($this->store, ['type' => 'formula', 'name' => 'Invalid', 'expression' => $expression])->assertUnprocessable();
    }
});

test('missing measurements are skipped without losing zero values', function () {
    $id = $this->id;
    $service = app(FormulaService::class);
    $evaluate = fn (string $formula) => $service->evaluate($formula, $this->collection, $this->article);
    expect($evaluate("row_count($id)"))->toBe(0)
        ->and($evaluate("row_max($id, 'weight')"))->toBeNull()
        ->and($evaluate("row_sum($id, 'weight')"))->toBe(0);
    $this->putJson($this->cell, ['revision' => 0, 'value' => [
        ['weight' => 0, 'reps' => 12], ['reps' => 10], ['weight' => 20], ['weight' => 10, 'reps' => 2],
    ]])->assertOk();
    expect($evaluate("row_avg($id, 'weight * reps')"))->toEqual(10)
        ->and($evaluate("row_avg($id, 'weight')"))->toEqual(10)
        ->and($evaluate("row_count($id)"))->toEqual(4);
});

test('sorting a repeater column uses the row count instead of encoded text', function () {
    $this->putJson($this->cell, ['revision' => 0, 'value' => [['weight' => 1], ['weight' => 2]]])->assertOk();
    $other = $this->article->replicate();
    $other->title = 'B';
    $other->save();
    $this->putJson(route('collections.cells.update', [$this->collection->workspace, $this->collection, $other, $this->id]), [
        'revision' => 0, 'value' => [['weight' => 9]],
    ])->assertOk();
    $entries = $this->collection->articles();
    app(SortCollectionEntries::class)->apply($entries, $this->collection, [['property_id' => $this->id, 'direction' => 'asc']]);
    expect($entries->pluck('title')->all())->toBe(['B', 'A']);
});

test('calculated fields are read-only and available to formulas and charts after renaming and reordering', function () {
    $id = $this->id;
    $rows = [['weight' => 100, 'reps' => 12], ['weight' => 110, 'reps' => 10], ['weight' => 110, 'reps' => 8], ['weight' => 20, 'reps' => 0], ['weight' => 9]];
    $this->putJson($this->cell, ['revision' => 0, 'value' => $rows])->assertOk();
    $fields = [...$this->fields, ['key' => 'volume', 'label' => 'Volume', 'type' => 'formula', 'expression' => 'weight * reps', 'unit' => 'kg', 'decimal_places' => 2],
        ['key' => 'ratio', 'label' => 'Ratio', 'type' => 'formula', 'expression' => '-(weight + 1) / reps']];
    $preview = ['mode' => 'sum', 'field' => 'volume', 'show_count' => true];
    $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => $fields, 'preview' => $preview])->assertOk()
        ->assertJsonPath('configuration.fields.6.instructions', ['*', 'weight', 'reps'])
        ->assertJsonPath('configuration.preview', $preview);
    $this->putJson($this->cell, ['revision' => 1, 'value' => [['weight' => 1, 'volume' => 99]]])->assertUnprocessable();
    $this->postJson($this->store, ['type' => 'formula', 'name' => 'Total', 'expression' => "row_sum($id, 'volume')"])->assertRedirect();
    $this->get(route('collections.show', [$this->collection->workspace, $this->collection]))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where('properties.1.formula.preview.instructions.aggregate', 'row_sum')
        ->where('properties.1.formula.preview.instructions.expression', 'volume')
        ->where('properties.1.formula.preview.instructions.computed.volume', ['*', 'weight', 'reps']));
    $fields[0]['label'] = 'kg';
    $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => array_reverse($fields)])->assertOk();
    $chart = app(CollectionChartData::class)->forCollection($this->collection);
    $total = $this->collection->properties->firstWhere('type', 'formula');
    expect($chart['entries']->first()->formula_results[$total->id]['value'])->toEqual(3180)
        ->and(app(FormulaService::class)->evaluate("row_count($id)", $this->collection, $this->article))->toEqual(5)
        ->and(app(FormulaService::class)->evaluate("row_min($id, 'ratio')", $this->collection, $this->article))->toEqual(-111 / 8)
        ->and(json_decode($this->article->propertyValues()->sole()->value_text, true))->toEqual($rows);
    $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => $this->fields, 'preview' => ['mode' => 'compact']])->assertUnprocessable();
    $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => array_slice($fields, 0, 7)])->assertOk();
});

test('preview and row formulas reject invalid references and incompatible fields', function () {
    $formula = ['type' => 'formula', 'key' => 'total', 'label' => 'Total', 'expression' => 'weight * reps'];
    $payload = ['name' => 'More', 'type' => 'repeater', 'fields' => [...$this->fields, $formula]];
    $this->postJson($this->store, [...$payload, 'preview' => ['mode' => 'avg', 'field' => 'total']])->assertRedirect();
    foreach (['note + 1', 'total + 1', 'missing', 'weight ** 2', 'weight +', 'reps.foo'] as $expression) {
        $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => [...$this->fields, $formula, [...$formula, 'key' => 'other', 'label' => 'Other', 'expression' => $expression]]])->assertUnprocessable();
    }
    foreach ([['mode' => 'first'], ['mode' => 'max', 'field' => 'note'], ['mode' => 'last', 'field' => 'unknown'], ['mode' => 'unknown']] as $preview) {
        $this->patchJson($this->edit, ['name' => 'Sets', 'preview' => $preview])->assertUnprocessable();
    }
    $this->patchJson($this->edit, ['name' => 'Sets', 'preview' => ['mode' => 'first', 'field' => 'note']])->assertOk();
    $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => array_slice($this->fields, 3)])->assertUnprocessable();
});

test('number units are optional, validated per row and keep the raw number usable in formulas', function () {
    $fields = $this->fields;
    $fields[0]['variable_unit'] = true;
    $fields[1]['unit'] = 'Stk';
    $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => $fields])->assertOk();
    $stored = $this->collection->properties()->sole()->configuration['fields'];
    expect($stored[0]['variable_unit'])->toBeTrue()->and($stored[1]['unit'])->toBe('Stk');

    foreach ([['_unit_weight' => 'g'], ['weight' => 1, '_unit_weight' => str_repeat('g', 51)],
        ['reps' => 2, '_unit_reps' => 'kg'], ['weight' => 1, '_unit_weight' => ['x']]] as $invalid) {
        $this->putJson($this->cell, ['revision' => 0, 'value' => [$invalid]])->assertUnprocessable();
    }
    $rows = [['weight' => 0, '_unit_weight' => 'g'], ['weight' => 2.5, '_unit_weight' => 'kg'], ['weight' => 1]];
    $response = $this->putJson($this->cell, ['revision' => 0, 'value' => $rows])->assertOk();
    expect(json_decode($response->json('value_text'), true))->toBe($rows);
    expect(app(FormulaService::class)->evaluate("row_max($this->id, 'weight')", $this->collection, $this->article))->toEqual(2.5);

    $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => $this->fields])->assertUnprocessable();
    $this->putJson($this->cell, ['revision' => 1, 'value' => [['weight' => 3]]])->assertOk();
    $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => $this->fields])->assertOk();
});

test('unused fields can be removed without confirmation even when other fields have values', function () {
    $rows = [['weight' => 0], ['done' => false]];
    $this->putJson($this->cell, ['revision' => 0, 'value' => $rows])->assertOk();
    $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => array_slice($this->fields, 0, 4)])->assertOk()
        ->assertJsonCount(4, 'configuration.fields');
    $cell = $this->article->propertyValues()->sole();
    expect(json_decode($cell->value_text, true))->toBe($rows)->and($cell->revision)->toBe(1);
});

test('confirmed removal counts distinct rows across articles and preserves other values and variable units', function () {
    $fields = $this->fields;
    $fields[0]['variable_unit'] = true;
    $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => $fields])->assertOk();
    $rows = [['weight' => 0, '_unit_weight' => 'kg', 'note' => 'kg', 'done' => false], ['reps' => 3], ['done' => false]];
    $this->putJson($this->cell, ['revision' => 0, 'value' => $rows])->assertOk();
    $other = $this->article->replicate();
    $other->save();
    $this->putJson(route('collections.cells.update', [$this->collection->workspace, $this->collection, $other, $this->id]), [
        'revision' => 0, 'value' => [['note' => 'only']],
    ])->assertOk();
    $changes = ['name' => 'Updated', 'fields' => [$fields[0], $fields[1]]];
    $version = $this->patchJson($this->edit, $changes)->assertUnprocessable()
        ->assertJsonPath('removal.count', 3)->json('removal.version');
    expect($this->collection->properties()->sole()->name)->toBe('Sets')
        ->and(json_decode($this->article->propertyValues()->sole()->value_text, true))->toBe($rows);

    $rows[0]['note'] = 'changed';
    $this->putJson($this->cell, ['revision' => 1, 'value' => $rows])->assertOk();
    $next = $this->patchJson($this->edit, $changes + ['removal_version' => $version])->assertUnprocessable()
        ->assertJsonPath('removal.count', 3)->json('removal.version');
    expect($next)->not->toBe($version)
        ->and(json_decode($this->article->propertyValues()->sole()->value_text, true))->toBe($rows);
    $this->patchJson($this->edit, $changes + ['removal_version' => $next])->assertOk();
    $cell = $this->article->propertyValues()->sole();
    expect(json_decode($cell->value_text, true))->toBe([['weight' => 0, '_unit_weight' => 'kg'], ['reps' => 3]])
        ->and($cell->revision)->toBe(3)
        ->and($other->propertyValues()->sole()->value_text)->toBeNull();
    $this->putJson($this->cell, ['revision' => 2, 'value' => []])->assertConflict();
    $removeWeight = ['name' => 'Updated', 'fields' => [$fields[1]]];
    $version = $this->patchJson($this->edit, $removeWeight)->assertUnprocessable()
        ->assertJsonPath('removal.count', 1)->json('removal.version');
    $this->patchJson($this->edit, $removeWeight + ['removal_version' => $version])->assertOk();
    expect(json_decode($cell->fresh()->value_text, true))->toBe([['reps' => 3]]);
});

test('row and collection formulas block removal before confirmation', function () {
    $formula = ['key' => 'total', 'type' => 'formula', 'label' => 'Total', 'expression' => 'weight * reps'];
    $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => [...$this->fields, $formula]])->assertOk();
    $this->putJson($this->cell, ['revision' => 0, 'value' => [['weight' => 4, 'reps' => 5]]])->assertOk();
    $changes = ['name' => 'Sets', 'fields' => array_slice($this->fields, 1)];
    $this->patchJson($this->edit, ['name' => 'Sets', 'fields' => [...$changes['fields'], $formula]])
        ->assertUnprocessable()->assertJsonValidationErrors('fields')->assertJsonMissingPath('removal');
    $this->postJson($this->store, ['type' => 'formula', 'name' => 'Maximum', 'expression' => "row_max($this->id, 'weight')"])->assertRedirect();
    $this->patchJson($this->edit, $changes)->assertUnprocessable()->assertJsonValidationErrors('expression')->assertJsonMissingPath('removal');
    expect($this->collection->properties()->findOrFail($this->id)->configuration['fields'][0]['key'])->toBe('weight');
});
