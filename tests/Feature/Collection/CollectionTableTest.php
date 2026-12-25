<?php

use App\Models\Article;
use App\Models\Property;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

function tableWorkspace(): array
{
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Tabelle', 'slug' => 'tabelle']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Aufgaben']);
    $view = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Alle Einträge', 'presentation_type' => 'table', 'query_definition' => ['sorts' => []]]);

    return [$editor, $workspace, $collection, $view];
}

test('creates a bible reference property and saves or clears a reference', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Bibelstelle', 'type' => 'bible_reference'])->assertRedirect();
    $property = $collection->properties()->where('type', 'bible_reference')->sole();
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Lied']);
    $url = route('collections.cells.update', [$workspace, $collection, $article, $property]);
    $reference = json_encode(['translation' => 'sch_esword', 'book' => 'johannes', 'chapter' => 3, 'start' => 16, 'end' => 17, 'label' => 'Johannes 3,16–17'], JSON_THROW_ON_ERROR);

    $this->putJson($url, ['revision' => 0, 'value' => $reference])->assertOk()->assertJsonPath('value_text', $reference);
    $this->putJson($url, ['revision' => 1, 'value' => 'kein json'])->assertUnprocessable();
    $this->putJson($url, ['revision' => 1, 'value' => '{}'])->assertUnprocessable();
    $this->putJson($url, ['revision' => 1, 'value' => null])->assertOk()->assertJsonPath('value_text', null);
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $this->actingAs($viewer)->putJson($url, ['revision' => 2, 'value' => $reference])->assertForbidden();
});

test('creates an empty collection entry with its document through an inertia redirect', function () {
    [$editor, $workspace, $collection] = tableWorkspace();

    $this->actingAs($editor)->post(route('collections.entries.store', [$workspace, $collection]))->assertRedirect();

    $article = Article::query()->where('collection_id', $collection->id)->sole();
    expect($article->workspace_id)->toBe($workspace->id)->and($article->title)->toBe('');
    $this->assertDatabaseHas('article_documents', ['article_id' => $article->id]);
});

test('can create an entry and redirect directly to that entry', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Vorhanden']);

    $response = $this->actingAs($editor)->post(route('collections.entries.store', [$workspace, $collection]), ['open_after_create' => true]);

    $created = $collection->articles()->where('title', '')->sole();
    $response->assertRedirect(route('articles.show', [$workspace, $created]));
    $this->assertDatabaseHas('article_documents', ['article_id' => $created->id]);
});

test('rejects an invalid open after creation flag', function () {
    [$editor, $workspace, $collection] = tableWorkspace();

    $this->actingAs($editor)->postJson(route('collections.entries.store', [$workspace, $collection]), ['open_after_create' => 'invalid'])->assertUnprocessable()->assertJsonValidationErrors('open_after_create');
    expect($collection->articles()->count())->toBe(0);
});

test('creates a collection entry with its map location', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $property = $collection->properties()->create(['name' => 'Ort', 'key' => 'ort', 'type' => 'location']);

    $response = $this->actingAs($editor)->postJson(route('collections.entries.store', [$workspace, $collection]), [
        'title' => 'Wien',
        'location' => ['property_id' => $property->id, 'latitude' => 48.2082, 'longitude' => 16.3738],
    ])->assertCreated();

    $article = $collection->articles()->sole();
    $response->assertJsonPath('id', $article->id);
    expect($article->title)->toBe('Wien');
    $this->assertDatabaseHas('article_documents', ['article_id' => $article->id]);
    $this->assertDatabaseHas('property_values', ['article_id' => $article->id, 'property_id' => $property->id, 'latitude' => 48.2082, 'longitude' => 16.3738]);
});

test('creates an untitled map entry directly at the selected coordinates', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $property = $collection->properties()->create(['name' => 'Ort', 'key' => 'ort', 'type' => 'location']);

    $response = $this->actingAs($editor)->postJson(route('collections.entries.store', [$workspace, $collection]), [
        'location' => ['property_id' => $property->id, 'latitude' => 48.2082, 'longitude' => 16.3738],
    ])->assertCreated();

    $article = $collection->articles()->sole();
    $response->assertJsonPath('id', $article->id);
    expect($article->title)->toBe('');
    $this->assertDatabaseHas('article_documents', ['article_id' => $article->id]);
    $this->assertDatabaseHas('property_values', ['article_id' => $article->id, 'property_id' => $property->id, 'latitude' => 48.2082, 'longitude' => 16.3738]);
});

test('rejects invalid map entry data and unauthorized creation', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $property = $collection->properties()->create(['name' => 'Ort', 'key' => 'ort', 'type' => 'location']);
    $text = $collection->properties()->create(['name' => 'Text', 'key' => 'text', 'type' => 'text']);
    $other = $workspace->collections()->create(['name' => 'Andere']);
    $foreign = $other->properties()->create(['name' => 'Ort', 'key' => 'ort', 'type' => 'location']);
    $url = route('collections.entries.store', [$workspace, $collection]);
    $data = ['title' => 'Wien', 'location' => ['property_id' => $property->id, 'latitude' => 48.2, 'longitude' => 16.3]];

    $this->actingAs($viewer)->postJson($url, $data)->assertForbidden();
    $this->actingAs($editor)->postJson($url, array_replace_recursive($data, ['location' => ['property_id' => $foreign->id]]))->assertUnprocessable();
    $this->actingAs($editor)->postJson($url, array_replace_recursive($data, ['location' => ['property_id' => $text->id]]))->assertUnprocessable();
    $this->actingAs($editor)->postJson($url, array_replace_recursive($data, ['location' => ['latitude' => 91]]))->assertUnprocessable()->assertJsonValidationErrors('location.latitude');
    $this->actingAs($editor)->postJson($url, array_replace_recursive($data, ['title' => str_repeat('x', 256)]))->assertUnprocessable()->assertJsonValidationErrors('title');
    expect($collection->articles()->count())->toBe(0);
});

test('creates a property and puts it into every table view', function () {
    [$editor, $workspace, $collection, $view] = tableWorkspace();
    $secondView = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Zweite', 'presentation_type' => 'table', 'query_definition' => ['sorts' => []]]);

    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Status', 'type' => 'select', 'options' => ['Offen', 'Erledigt']])->assertRedirect();

    $property = Property::query()->where('collection_id', $collection->id)->sole();
    $this->assertDatabaseHas('property_options', ['property_id' => $property->id, 'label' => 'Offen']);
    $this->assertDatabaseHas('view_columns', ['view_id' => $view->id, 'property_id' => $property->id]);
    $this->assertDatabaseHas('view_columns', ['view_id' => $secondView->id, 'property_id' => $property->id]);
});

test('rejects a select property without options', function () {
    [$editor, $workspace, $collection] = tableWorkspace();

    $this->actingAs($editor)->from(route('collections.show', [$workspace, $collection]))->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Status', 'type' => 'select', 'options' => []])->assertRedirect(route('collections.show', [$workspace, $collection]))->assertSessionHasErrors('options');
});

test('stores each collection cell in the property type specific value column', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $number = $collection->properties()->create(['name' => 'Aufwand', 'key' => 'aufwand', 'type' => 'number']);
    $date = $collection->properties()->create(['name' => 'Termin', 'key' => 'termin', 'type' => 'date']);
    $boolean = $collection->properties()->create(['name' => 'Erledigt', 'key' => 'erledigt', 'type' => 'boolean']);

    $this->actingAs($editor)->putJson(route('collections.cells.update', [$workspace, $collection, $article, $number]), ['revision' => 0, 'value' => 2.5])->assertOk();
    $this->actingAs($editor)->putJson(route('collections.cells.update', [$workspace, $collection, $article, $date]), ['revision' => 0, 'value' => '2026-11-02'])->assertOk();
    $this->actingAs($editor)->putJson(route('collections.cells.update', [$workspace, $collection, $article, $boolean]), ['revision' => 0, 'value' => true])->assertOk();

    $this->assertDatabaseHas('property_values', ['article_id' => $article->id, 'property_id' => $number->id, 'value_number' => 2.5]);
    expect($article->propertyValues()->where('property_id', $date->id)->sole()->value_date->toDateString())->toBe('2026-11-02');
    $this->assertDatabaseHas('property_values', ['article_id' => $article->id, 'property_id' => $boolean->id, 'value_boolean' => true]);
});

test('stores a single select cell as one option relationship', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $property = $collection->properties()->create(['name' => 'Status', 'key' => 'status', 'type' => 'select']);
    $option = $property->options()->create(['value' => 'offen', 'label' => 'Offen']);

    $this->actingAs($editor)->putJson(route('collections.cells.update', [$workspace, $collection, $article, $property]), ['revision' => 0, 'option_id' => $option->id])->assertOk();

    $valueId = $article->propertyValues()->where('property_id', $property->id)->value('id');
    $this->assertDatabaseHas('property_value_options', ['property_value_id' => $valueId, 'property_option_id' => $option->id]);
    $this->assertDatabaseHas('property_values', ['id' => $valueId, 'value_text' => null]);
});

test('updates only valid table view sorts and column positions', function () {
    [$editor, $workspace, $collection, $view] = tableWorkspace();
    $first = $collection->properties()->create(['name' => 'A', 'key' => 'a', 'type' => 'text']);
    $second = $collection->properties()->create(['name' => 'B', 'key' => 'b', 'type' => 'text']);
    $view->columns()->create(['property_id' => $first->id, 'position' => 0]);
    $view->columns()->create(['property_id' => $second->id, 'position' => 1]);

    $this->actingAs($editor)->putJson(route('collections.view.update', [$workspace, $collection]), ['sorts' => [['property_id' => $second->id, 'direction' => 'desc']], 'expected_columns' => [$first->id, $second->id], 'columns' => [$second->id, $first->id]])->assertOk();

    expect($view->fresh()->query_definition)->toBe(['sorts' => [['property_id' => $second->id, 'direction' => 'desc']]]);
    $this->assertDatabaseHas('view_columns', ['view_id' => $view->id, 'property_id' => $second->id, 'position' => 0]);
    expect($second->fresh()->position)->toBe(0);
});

test('renames the title column only for this collection without changing articles or settings', function () {
    [$editor, $workspace, $collection, $view] = tableWorkspace();
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Wildspitze']);
    $other = $workspace->collections()->create(['name' => 'Bücher']);
    $otherView = $other->views()->create(['workspace_id' => $workspace->id, 'name' => 'Alle', 'presentation_type' => 'table']);
    $view->update(['settings' => ['title_column_width' => 320]]);
    $url = route('collections.view.update', [$workspace, $collection]);
    $this->actingAs($editor)->putJson($url, ['title_column_name' => ' Gipfel '])->assertOk()
        ->assertJsonPath('settings.title_column_name', 'Gipfel')
        ->assertJsonPath('settings.title_column_width', 320);
    $this->putJson($url, ['column_width' => ['property_id' => 0, 'width' => 240]])->assertOk();
    $this->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn ($page) => $page
        ->where('view.settings.title_column_name', 'Gipfel')
        ->where('view.settings.title_column_width', 240));
    expect($article->fresh()->title)->toBe('Wildspitze')
        ->and($otherView->fresh()->settings['title_column_name'] ?? null)->toBeNull();

    foreach ([' ', str_repeat('a', 256)] as $invalid) {
        $this->putJson($url, ['title_column_name' => $invalid])->assertJsonValidationErrors('title_column_name');
    }
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $this->actingAs($viewer)->putJson($url, ['title_column_name' => 'Andere'])->assertForbidden();
    expect($view->fresh()->settings['title_column_name'])->toBe('Gipfel');
});

test('hides only the property header label and preserves its width and settings', function () {
    [$editor, $workspace, $collection, $view] = tableWorkspace();
    $property = $collection->properties()->create(['name' => 'Griff', 'key' => 'griff', 'type' => 'text']);
    $column = $view->columns()->create(['property_id' => $property->id, 'position' => 0, 'width' => 182, 'settings' => ['existing' => true]]);
    $url = route('collections.view.update', [$workspace, $collection]);
    $payload = ['column_label' => ['property_id' => $property->id, 'hidden' => true]];
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $this->actingAs($viewer)->putJson($url, $payload)->assertForbidden();
    $this->actingAs($editor)->putJson($url, ['column_label' => ['property_id' => 0, 'hidden' => true]])->assertUnprocessable();
    $this->putJson($url, ['column_label' => ['property_id' => $property->id]])->assertUnprocessable();
    $other = $workspace->collections()->create(['name' => 'Andere']);
    $foreign = $other->properties()->create(['name' => 'Ort', 'key' => 'ort', 'type' => 'text']);
    $this->putJson($url, ['column_label' => ['property_id' => $foreign->id, 'hidden' => true]])->assertNotFound();

    foreach ([true, false] as $hidden) {
        $payload['column_label']['hidden'] = $hidden;
        $this->putJson($url, $payload)->assertOk();
        $this->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn ($page) => $page
            ->where('view.columns.0.settings.hide_name', $hidden)
            ->where('properties.0.name', 'Griff'));
        expect($column->fresh()->width)->toBe(182)
            ->and($column->fresh()->settings['existing'])->toBeTrue();
    }
});

test('stores title and property column widths with the table view', function () {
    [$editor, $workspace, $collection, $view] = tableWorkspace();
    $property = $collection->properties()->create(['name' => 'Status', 'key' => 'status', 'type' => 'text']);
    $column = $view->columns()->create(['property_id' => $property->id, 'position' => 0]);
    $view->update(['settings' => ['existing' => 'preserved']]);
    $url = route('collections.view.update', [$workspace, $collection]);

    $this->actingAs($editor)->putJson($url, ['column_width' => ['property_id' => 0, 'width' => 360]])->assertOk();
    $this->putJson($url, ['column_width' => ['property_id' => $property->id, 'width' => 245]])->assertOk();

    expect($view->fresh()->settings)->toBe(['existing' => 'preserved', 'title_column_width' => 360])
        ->and($column->fresh()->width)->toBe(245);
    $this->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn ($page) => $page
        ->where('view.settings.title_column_width', 360)
        ->where('view.columns.0.width', 245));
});

test('rejects unauthorized or invalid column widths and columns from other collections', function () {
    [$editor, $workspace, $collection, $view] = tableWorkspace();
    $property = $collection->properties()->create(['name' => 'Status', 'key' => 'status', 'type' => 'text']);
    $view->columns()->create(['property_id' => $property->id, 'position' => 0, 'width' => 200]);
    $foreign = $workspace->collections()->create(['name' => 'Andere']);
    $foreignProperty = $foreign->properties()->create(['name' => 'Anders', 'key' => 'andere', 'type' => 'text']);
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $url = route('collections.view.update', [$workspace, $collection]);

    $this->actingAs($viewer)->putJson($url, ['column_width' => ['property_id' => $property->id, 'width' => 300]])->assertForbidden();
    $this->actingAs($editor)->putJson($url, ['column_width' => ['property_id' => $foreignProperty->id, 'width' => 300]])->assertNotFound();
    foreach ([0, 39, 4001, 'bad'] as $width) {
        $this->putJson($url, ['column_width' => ['property_id' => $property->id, 'width' => $width]])->assertUnprocessable();
    }
    $this->assertDatabaseHas('view_columns', ['view_id' => $view->id, 'property_id' => $property->id, 'width' => 200]);
});

test('creates properties on either side of a column and saves order across table views', function () {
    [$editor, $workspace, $collection, $view] = tableWorkspace();
    $otherView = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Zweite', 'presentation_type' => 'table']);
    $first = $collection->properties()->create(['name' => 'A', 'key' => 'a', 'type' => 'text', 'position' => 0]);
    $second = $collection->properties()->create(['name' => 'B', 'key' => 'b', 'type' => 'text', 'position' => 1]);
    foreach ([$view, $otherView] as $table) {
        $table->columns()->create(['property_id' => $first->id, 'position' => 0]);
        $table->columns()->create(['property_id' => $second->id, 'position' => 1]);
    }
    $url = route('collections.properties.store', [$workspace, $collection]);

    $this->actingAs($editor)->post($url, ['name' => 'Links', 'type' => 'text', 'insert_relative_to' => $second->id, 'insert_side' => 'left'])->assertRedirect();
    $left = $collection->properties()->where('name', 'Links')->sole();
    $this->post($url, ['name' => 'Rechts', 'type' => 'text', 'insert_relative_to' => $first->id, 'insert_side' => 'right'])->assertRedirect();
    $right = $collection->properties()->where('name', 'Rechts')->sole();
    $expected = [$first->id, $right->id, $left->id, $second->id];
    expect($view->columns()->orderBy('position')->pluck('property_id')->all())->toBe($expected)
        ->and($otherView->columns()->orderBy('position')->pluck('property_id')->all())->toBe($expected)
        ->and($collection->properties()->orderBy('position')->pluck('id')->all())->toBe($expected);

    $this->post($url, ['name' => 'Am Anfang', 'type' => 'text', 'insert_relative_to' => 0, 'insert_side' => 'right'])->assertRedirect();
    expect($view->columns()->orderBy('position')->first()->property_id)->toBe($collection->properties()->where('name', 'Am Anfang')->sole()->id);
});

test('rejects invalid insertion anchors and unauthorized property creation', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $other = $workspace->collections()->create(['name' => 'Andere']);
    $foreign = $other->properties()->create(['name' => 'Fremd', 'key' => 'fremd', 'type' => 'text']);
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $url = route('collections.properties.store', [$workspace, $collection]);

    $this->actingAs($editor)->postJson($url, ['name' => 'Ungültig', 'type' => 'text', 'insert_relative_to' => $foreign->id, 'insert_side' => 'left'])->assertUnprocessable();
    $this->postJson($url, ['name' => 'Ungültig', 'type' => 'text', 'insert_relative_to' => 0, 'insert_side' => 'left'])->assertUnprocessable();
    $this->postJson($url, ['name' => 'Ungültig', 'type' => 'text', 'insert_relative_to' => 1])->assertUnprocessable();
    $this->actingAs($viewer)->postJson($url, ['name' => 'Ungültig', 'type' => 'text', 'insert_relative_to' => 0, 'insert_side' => 'right'])->assertForbidden();
    expect($collection->properties()->count())->toBe(0);
});

test('persists title sorting in both directions and keeps other view settings', function () {
    [$editor, $workspace, $collection, $view] = tableWorkspace();
    $view->update(['query_definition' => ['sorts' => [], 'other' => 'keep']]);
    Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Alpha']);
    Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Zulu']);
    $url = route('collections.view.update', [$workspace, $collection]);

    $this->actingAs($editor)->putJson($url, ['sorts' => [['property_id' => 0, 'direction' => 'desc']]])->assertOk();
    expect($view->fresh()->query_definition)->toBe(['sorts' => [['property_id' => 0, 'direction' => 'desc']], 'other' => 'keep']);
    $this->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn ($page) => $page->where('entries.0.title', 'Zulu')->where('entries.1.title', 'Alpha'));

    $this->putJson($url, ['sorts' => [['property_id' => 0, 'direction' => 'asc']]])->assertOk();
    $this->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn ($page) => $page->where('entries.0.title', 'Alpha')->where('entries.1.title', 'Zulu'));
    $this->putJson($url, ['sorts' => [['property_id' => 0, 'direction' => 'asc'], ['property_id' => 0, 'direction' => 'desc']]])->assertUnprocessable();
});

test('sorts collection entries by a saved numeric property', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $property = $collection->properties()->create(['name' => 'Zahl', 'key' => 'zahl', 'type' => 'number']);
    $first = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Klein']);
    $second = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Groß']);
    $first->propertyValues()->forceCreate(['property_id' => $property->id, 'value_number' => 1]);
    $second->propertyValues()->forceCreate(['property_id' => $property->id, 'value_number' => 9]);
    $url = route('collections.view.update', [$workspace, $collection]);

    $this->actingAs($editor)->putJson($url, ['sorts' => [['property_id' => $property->id, 'direction' => 'desc']]])->assertOk();
    $this->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn ($page) => $page->where('entries.0.title', 'Groß')->where('entries.1.title', 'Klein'));
    $this->putJson($url, ['sorts' => [['property_id' => $property->id, 'direction' => 'asc']]])->assertOk();
    $this->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn ($page) => $page->where('entries.0.title', 'Klein')->where('entries.1.title', 'Groß'));
});

test('sorts entries by the first selected option in a multi select property', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $property = $collection->properties()->create(['name' => 'Tags', 'key' => 'tags', 'type' => 'multi_select']);
    $early = $property->options()->create(['value' => 'a', 'label' => 'A', 'position' => 0]);
    $late = $property->options()->create(['value' => 'b', 'label' => 'B', 'position' => 1]);
    $first = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Erster']);
    $second = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Zweiter']);
    $first->propertyValues()->forceCreate(['property_id' => $property->id])->options()->attach([$late->id, $early->id]);
    $second->propertyValues()->forceCreate(['property_id' => $property->id])->options()->attach($late);

    $this->actingAs($editor)->putJson(route('collections.view.update', [$workspace, $collection]), ['sorts' => [['property_id' => $property->id, 'direction' => 'asc']]])->assertOk();
    $this->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn ($page) => $page->where('entries.0.title', 'Erster')->where('entries.1.title', 'Zweiter'));
});

test('sorts relation properties by the first accessible target title', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $property = $collection->properties()->create(['name' => 'Bezug', 'key' => 'bezug', 'type' => 'relation']);
    $first = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Erster']);
    $second = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Zweiter']);
    $alpha = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Alpha']);
    $zulu = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Zulu']);
    $first->outgoingRelations()->forceCreate(['property_id' => $property->id, 'target_article_id' => $alpha->id]);
    $second->outgoingRelations()->forceCreate(['property_id' => $property->id, 'target_article_id' => $zulu->id]);

    $this->actingAs($editor)->putJson(route('collections.view.update', [$workspace, $collection]), ['sorts' => [['property_id' => $property->id, 'direction' => 'desc']]])->assertOk();
    $this->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn ($page) => $page->where('entries.0.title', 'Zweiter')->where('entries.1.title', 'Erster'));
});

test('stores a selected icon in a collection property configuration', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $property = $collection->properties()->create(['name' => 'Status', 'key' => 'status', 'type' => 'select']);

    $this->actingAs($editor)
        ->putJson(route('collections.properties.icon.update', [$workspace, $collection, $property]), ['icon_type' => 'lucide', 'icon' => 'CircleCheck'])
        ->assertOk()
        ->assertJsonPath('configuration.icon', 'CircleCheck');

    expect($property->fresh()->configuration)->toBe(['icon_type' => 'lucide', 'icon' => 'CircleCheck']);
});

test('renames a collection property', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $property = $collection->properties()->create(['name' => 'Datum', 'key' => 'datum', 'type' => 'date']);

    $this->actingAs($editor)
        ->patchJson(route('collections.properties.update', [$workspace, $collection, $property]), ['name' => 'Termin'])
        ->assertOk()
        ->assertJsonPath('name', 'Termin');

    expect($property->fresh()->name)->toBe('Termin');
});

test('creates tags on a multi select property and rejects duplicates', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $property = $collection->properties()->create(['name' => 'Tags', 'key' => 'tags', 'type' => 'multi_select']);
    $url = route('collections.properties.options.store', [$workspace, $collection, $property]);

    $this->actingAs($editor)->postJson($url, ['label' => 'Idee'])->assertCreated()->assertJsonPath('label', 'Idee');
    $this->assertDatabaseHas('property_options', ['property_id' => $property->id, 'label' => 'Idee']);
    $this->actingAs($editor)->postJson($url, ['label' => 'Idee'])->assertUnprocessable();
});

test('only editors can create tags and only on multi select properties', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $property = $collection->properties()->create(['name' => 'Tags', 'key' => 'tags', 'type' => 'multi_select']);
    $select = $collection->properties()->create(['name' => 'Status', 'key' => 'status', 'type' => 'select']);

    $this->actingAs($viewer)->postJson(route('collections.properties.options.store', [$workspace, $collection, $property]), ['label' => 'Idee'])->assertForbidden();
    $this->actingAs($editor)->postJson(route('collections.properties.options.store', [$workspace, $collection, $select]), ['label' => 'Idee'])->assertUnprocessable();
});

test('creates multi select properties with no tags or with colored tags', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Leer', 'type' => 'multi_select', 'options' => []])->assertRedirect()->assertSessionHasNoErrors();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Tags', 'type' => 'multi_select', 'options' => ['Idee'], 'option_colors' => ['#123456']])->assertRedirect()->assertSessionHasNoErrors();
    $property = $collection->properties()->where('name', 'Tags')->sole();
    $this->assertDatabaseHas('property_options', ['property_id' => $property->id, 'label' => 'Idee', 'color' => '#123456']);
});

test('rejects invalid option colors', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Tags', 'type' => 'multi_select', 'options' => ['Idee'], 'option_colors' => ['invalid']])->assertSessionHasErrors('option_colors.0');
});

test('stores and removes multiple internal page relations', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $source = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Quelle']);
    $first = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Erste']);
    $second = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Zweite']);
    $property = $collection->properties()->create(['name' => 'Seiten', 'key' => 'seiten', 'type' => 'relation']);
    $url = route('collections.cells.update', [$workspace, $collection, $source, $property]);

    $this->actingAs($editor)->putJson($url, ['revision' => 0, 'article_ids' => [$first->id, $second->id]])->assertOk();
    expect($source->outgoingRelations()->where('property_id', $property->id)->count())->toBe(2);
    $this->actingAs($editor)->putJson($url, ['revision' => 1, 'article_ids' => [$second->id]])->assertOk();
    $this->assertDatabaseMissing('article_relations', ['source_article_id' => $source->id, 'target_article_id' => $first->id, 'property_id' => $property->id]);
    $this->assertDatabaseHas('article_relations', ['source_article_id' => $source->id, 'target_article_id' => $second->id, 'property_id' => $property->id]);
});

test('rejects links to pages outside the workspace', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $source = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Quelle']);
    $other = Workspace::query()->create(['name' => 'Andere', 'slug' => 'andere']);
    $target = Article::query()->forceCreate(['workspace_id' => $other->id, 'title' => 'Fremd']);
    $property = $collection->properties()->create(['name' => 'Seiten', 'key' => 'seiten', 'type' => 'relation']);
    $this->actingAs($editor)->putJson(route('collections.cells.update', [$workspace, $collection, $source, $property]), ['revision' => 0, 'article_ids' => [$target->id]])->assertUnprocessable();
    $this->assertDatabaseMissing('article_relations', ['source_article_id' => $source->id, 'target_article_id' => $target->id]);
});

test('validates and stores email property values', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $property = $collection->properties()->create(['name' => 'E-Mail', 'key' => 'email', 'type' => 'email']);
    $url = route('collections.cells.update', [$workspace, $collection, $article, $property]);
    $this->actingAs($editor)->putJson($url, ['revision' => 0, 'value' => 'test@example.com'])->assertOk();
    $this->assertDatabaseHas('property_values', ['article_id' => $article->id, 'property_id' => $property->id, 'value_text' => 'test@example.com']);
    $this->actingAs($editor)->putJson($url, ['revision' => 1, 'value' => 'ungueltig'])->assertUnprocessable();
});

test('stores and clears a location with coordinates', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $property = $collection->properties()->create(['name' => 'Ort', 'key' => 'ort', 'type' => 'location']);
    $url = route('collections.cells.update', [$workspace, $collection, $article, $property]);
    $this->actingAs($editor)->putJson($url, ['revision' => 0, 'location' => ['label' => 'Wien', 'latitude' => 48.2082, 'longitude' => 16.3738]])->assertOk();
    $this->assertDatabaseHas('property_values', ['article_id' => $article->id, 'property_id' => $property->id, 'value_text' => 'Wien', 'latitude' => 48.2082, 'longitude' => 16.3738]);
    $this->actingAs($editor)->putJson($url, ['revision' => 1, 'location' => ['label' => 'Ungültig', 'latitude' => 91, 'longitude' => 16]])->assertUnprocessable();
    $this->actingAs($editor)->putJson($url, ['revision' => 1, 'location' => null])->assertOk();
    $this->assertDatabaseHas('property_values', ['article_id' => $article->id, 'property_id' => $property->id, 'value_text' => null, 'latitude' => null, 'longitude' => null]);
});

test('searches locations using nominatim and caches results', function () {
    [$editor, $workspace] = tableWorkspace();
    Cache::flush();
    Http::fake(['*' => Http::response([['display_name' => 'Wien, Österreich', 'lat' => '48.2082', 'lon' => '16.3738']])]);
    $url = route('locations.search', [$workspace, 'q' => 'Wien']);
    $this->actingAs($editor)->getJson($url)->assertOk()->assertJsonPath('data.0.label', 'Wien, Österreich')->assertJsonPath('data.0.latitude', 48.2082);
    $this->actingAs($editor)->getJson($url)->assertOk();
    Http::assertSentCount(1);
});

test('returns 503 when location search returns invalid JSON data', function () {
    [$editor, $workspace] = tableWorkspace();
    Cache::flush();
    Http::preventStrayRequests();
    Http::fake([config('services.nominatim.url').'*' => Http::response('null', 200, ['Content-Type' => 'application/json'])]);

    $this->actingAs($editor)->getJson(route('locations.search', [$workspace, 'q' => 'Wien']))
        ->assertStatus(503)
        ->assertJsonPath('message', 'Ortssuche vorübergehend nicht verfügbar.');

    Http::assertSentCount(1);
    expect(Cache::has('nominatim:'.hash('sha256', 'wien')))->toBeFalse();
});

test('stores and updates the number of displayed decimal places without changing other configuration or values', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Preis', 'type' => 'number', 'decimal_places' => 2])->assertRedirect();
    $property = $collection->properties()->where('name', 'Preis')->sole();
    expect($property->configuration['decimal_places'])->toBe(2);
    $property->update(['configuration' => ['decimal_places' => 2, 'icon' => 'Hash', 'icon_type' => 'lucide']]);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $article->propertyValues()->forceCreate(['property_id' => $property->id, 'value_number' => 12.345678]);
    $this->actingAs($editor)->patchJson(route('collections.properties.update', [$workspace, $collection, $property]), ['name' => 'Preis', 'decimal_places' => 0])->assertOk()->assertJsonPath('configuration.decimal_places', 0)->assertJsonPath('configuration.icon', 'Hash');
    expect((float) $article->propertyValues()->sole()->value_number)->toBe(12.345678);
});

test('defaults number properties to zero decimal places', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Zahl', 'type' => 'number'])->assertRedirect();
    expect($collection->properties()->sole()->configuration['decimal_places'])->toBe(0);
});

test('rejects invalid decimal place settings', function (mixed $digits) {
    [$editor, $workspace, $collection] = tableWorkspace();
    $property = $collection->properties()->create(['name' => 'Zahl', 'key' => 'zahl', 'type' => 'number']);
    $this->actingAs($editor)->patchJson(route('collections.properties.update', [$workspace, $collection, $property]), ['name' => 'Zahl', 'decimal_places' => $digits])->assertUnprocessable()->assertJsonValidationErrors('decimal_places');
    expect($property->fresh()->configuration)->toBeNull();
})->with([-1, 7, 1.5, 'invalid']);

test('rejects decimal place settings on other property types', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $property = $collection->properties()->create(['name' => 'Text', 'key' => 'text', 'type' => 'text']);
    $this->actingAs($editor)->patchJson(route('collections.properties.update', [$workspace, $collection, $property]), ['name' => 'Text', 'decimal_places' => 2])->assertUnprocessable()->assertJsonValidationErrors('decimal_places');
});

test('stores changes and removes units for number and formula properties without changing values', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Gewicht', 'type' => 'number', 'unit' => 'kg'])->assertRedirect()->assertSessionHasNoErrors();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Gesamt', 'type' => 'formula', 'expression' => '1 + 1', 'unit' => 'km'])->assertRedirect()->assertSessionHasNoErrors();
    $number = $collection->properties()->where('name', 'Gewicht')->sole();
    $formula = $collection->properties()->where('name', 'Gesamt')->sole();
    expect($number->configuration['unit'])->toBe('kg')->and($formula->configuration['unit'])->toBe('km');

    $number->update(['configuration' => ['decimal_places' => 2, 'icon' => 'Hash', 'unit' => 'kg']]);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $article->propertyValues()->forceCreate(['property_id' => $number->id, 'value_number' => 12.5]);
    $this->actingAs($editor)->patchJson(route('collections.properties.update', [$workspace, $collection, $number]), ['name' => 'Gewicht', 'unit' => null])->assertOk()->assertJsonPath('configuration.unit', null)->assertJsonPath('configuration.decimal_places', 2)->assertJsonPath('configuration.icon', 'Hash');
    $this->actingAs($editor)->patchJson(route('collections.properties.update', [$workspace, $collection, $formula]), ['name' => 'Gesamt', 'expression' => '1 + 1', 'unit' => 'm'])->assertOk()->assertJsonPath('configuration.unit', 'm');
    expect((float) $article->propertyValues()->sole()->value_number)->toBe(12.5);
});

test('rejects invalid units and units on other property types', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $number = $collection->properties()->create(['name' => 'Zahl', 'key' => 'zahl', 'type' => 'number']);
    $text = $collection->properties()->create(['name' => 'Text', 'key' => 'text', 'type' => 'text']);
    $this->actingAs($editor)->patchJson(route('collections.properties.update', [$workspace, $collection, $number]), ['name' => 'Zahl', 'unit' => str_repeat('x', 51)])->assertUnprocessable()->assertJsonValidationErrors('unit');
    $this->actingAs($editor)->patchJson(route('collections.properties.update', [$workspace, $collection, $text]), ['name' => 'Text', 'unit' => 'kg'])->assertUnprocessable()->assertJsonValidationErrors('unit');
    $this->actingAs($editor)->postJson(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Text', 'type' => 'text', 'unit' => 'kg'])->assertUnprocessable()->assertJsonValidationErrors('unit');
});

test('historical date properties save validate and sort years across eras', function () {
    [$editor, $workspace, $collection, $view] = tableWorkspace();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Datierung', 'type' => 'historical_date'])->assertRedirect()->assertSessionHasNoErrors();
    $property = $collection->properties()->where('type', 'historical_date')->sole();
    $later = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Später']);
    $earlier = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Früher']);
    $oldDate = json_encode(['year' => 500, 'era' => 'bce', 'approximate' => true], JSON_THROW_ON_ERROR);
    $newDate = json_encode(['year' => 1, 'era' => 'ce', 'approximate' => false], JSON_THROW_ON_ERROR);
    $url = route('collections.cells.update', [$workspace, $collection, $earlier, $property]);
    $this->putJson($url, ['revision' => 0, 'value' => $oldDate])->assertOk()->assertJsonPath('value_text', $oldDate);
    $this->putJson(route('collections.cells.update', [$workspace, $collection, $later, $property]), ['revision' => 0, 'value' => $newDate])->assertOk();
    $this->assertDatabaseHas('property_values', ['article_id' => $earlier->id, 'property_id' => $property->id, 'value_number' => -499]);
    $view->update(['query_definition' => ['sorts' => [['property_id' => $property->id, 'direction' => 'asc']]]]);
    $this->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn ($page) => $page->where('entries.0.id', $earlier->id)->where('entries.1.id', $later->id));
    foreach ([['year' => 0, 'era' => 'bce', 'approximate' => false], ['year' => 1, 'era' => 'invalid', 'approximate' => false], ['year' => 1, 'era' => 'ce', 'approximate' => 'yes']] as $invalid) {
        $this->putJson($url, ['revision' => 1, 'value' => json_encode($invalid, JSON_THROW_ON_ERROR)])->assertUnprocessable()->assertJsonValidationErrors('value');
    }
    $this->putJson($url, ['revision' => 1, 'value' => null])->assertOk()->assertJsonPath('value_text', null)->assertJsonPath('value_number', null);
});

test('status properties provide grouped defaults for new entries and allow changing status', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Status', 'type' => 'status'])->assertRedirect()->assertSessionHasNoErrors();
    $property = $collection->properties()->where('type', 'status')->with('options')->sole();
    expect($property->options->pluck('status_group')->all())->toBe(['todo', 'in_progress', 'done']);
    expect($property->options->where('is_default', true)->sole()->label)->toBe('Nicht begonnen');
    $this->post(route('collections.entries.store', [$workspace, $collection]))->assertRedirect();
    $article = $collection->articles()->sole();
    $value = $article->propertyValues()->where('property_id', $property->id)->sole();
    expect($value->options()->sole()->label)->toBe('Nicht begonnen');
    $done = $property->options->firstWhere('status_group', 'done');
    $this->putJson(route('collections.cells.update', [$workspace, $collection, $article, $property]), ['revision' => 0, 'option_id' => $done->id])->assertOk();
    expect($value->fresh()->options()->sole()->id)->toBe($done->id);
});

test('status options validate groups and a single default when edited', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Status', 'type' => 'status'])->assertRedirect();
    $property = $collection->properties()->where('type', 'status')->with('options')->sole();
    $options = $property->options->map(fn ($option) => ['id' => $option->id, 'label' => $option->label, 'color' => $option->color, 'status_group' => $option->status_group, 'is_default' => $option->is_default])->all();
    $options[0]['status_group'] = 'done';
    $options[0]['is_default'] = false;
    $options[1]['is_default'] = true;
    $url = route('collections.properties.update', [$workspace, $collection, $property]);
    $this->patchJson($url, ['name' => 'Status', 'options' => $options])->assertOk();
    expect($property->options()->where('is_default', true)->sole()->id)->toBe($options[1]['id']);
    $this->post(route('collections.entries.store', [$workspace, $collection]))->assertRedirect();
    expect($collection->articles()->sole()->propertyValues()->sole()->options()->sole()->id)->toBe($options[1]['id']);
    $options[0]['is_default'] = true;
    $this->patchJson($url, ['name' => 'Status', 'options' => $options])->assertUnprocessable()->assertJsonValidationErrors('options');
    $options[0]['is_default'] = false;
    $options[0]['status_group'] = 'invalid';
    $this->patchJson($url, ['name' => 'Status', 'options' => $options])->assertUnprocessable()->assertJsonValidationErrors('options.0.status_group');
});

test('status colors accept the tailwind palette and existing hex colors but reject other values', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Status', 'type' => 'status'])->assertRedirect();
    $property = $collection->properties()->where('type', 'status')->with('options')->sole();
    $options = $property->options->map(fn ($option) => ['id' => $option->id, 'label' => $option->label, 'color' => $option->color, 'status_group' => $option->status_group, 'is_default' => $option->is_default])->all();
    $options[0]['color'] = 'violet';
    $options[1]['color'] = '#3b82f6';
    $url = route('collections.properties.update', [$workspace, $collection, $property]);
    $this->patchJson($url, ['name' => 'Status', 'options' => $options])->assertOk();
    expect($property->options()->findOrFail($options[0]['id'])->color)->toBe('violet');
    expect($property->options()->findOrFail($options[1]['id'])->color)->toBe('#3b82f6');
    $options[0]['color'] = 'unlisted';
    $this->patchJson($url, ['name' => 'Status', 'options' => $options])->assertUnprocessable()->assertJsonValidationErrors('options.0.color');
});

test('multi select options accept tailwind colors and preserve existing hex colors', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), [
        'name' => 'Tags', 'type' => 'multi_select', 'options' => ['Neu', 'Alt'], 'option_colors' => ['violet', '#123456'],
    ])->assertRedirect()->assertSessionHasNoErrors();
    $property = $collection->properties()->where('type', 'multi_select')->with('options')->sole();
    expect($property->options->pluck('color')->all())->toBe(['violet', '#123456']);
    $options = $property->options->map(fn ($option) => ['id' => $option->id, 'label' => $option->label, 'color' => $option->color])->all();
    $options[0]['color'] = 'sky';
    $url = route('collections.properties.update', [$workspace, $collection, $property]);
    $this->patchJson($url, ['name' => 'Tags', 'options' => $options])->assertOk();
    expect($property->options()->orderBy('position')->pluck('color')->all())->toBe(['sky', '#123456']);
    $options[0]['color'] = 'invalid';
    $this->patchJson($url, ['name' => 'Tags', 'options' => $options])->assertUnprocessable()->assertJsonValidationErrors('options.0.color');
});

test('select properties accept palette colors while preserving existing colors', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), [
        'name' => 'Auswahl', 'type' => 'select', 'options' => ['Erste', 'Zweite'], 'option_colors' => ['blue', '#123456'],
    ])->assertRedirect()->assertSessionHasNoErrors();
    $property = $collection->properties()->where('type', 'select')->with('options')->sole();
    expect($property->options->pluck('color')->all())->toBe(['blue', '#123456']);
    $options = $property->options->map(fn ($option) => ['id' => $option->id, 'label' => $option->label, 'color' => $option->color])->all();
    $options[0]['color'] = 'rose';
    $url = route('collections.properties.update', [$workspace, $collection, $property]);
    $this->patchJson($url, ['name' => 'Auswahl', 'options' => $options])->assertOk();
    expect($property->options()->orderBy('position')->pluck('color')->all())->toBe(['rose', '#123456']);
    $options[0]['color'] = 'invalid';
    $this->patchJson($url, ['name' => 'Auswahl', 'options' => $options])->assertUnprocessable()->assertJsonValidationErrors('options.0.color');
});

test('url properties accept safe web addresses and reject other schemes', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Link', 'type' => 'url'])->assertRedirect()->assertSessionHasNoErrors();
    $property = $collection->properties()->where('type', 'url')->sole();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $url = route('collections.cells.update', [$workspace, $collection, $article, $property]);
    $this->putJson($url, ['revision' => 0, 'value' => 'https://example.org/page'])->assertOk()->assertJsonPath('value_text', 'https://example.org/page');
    $this->putJson($url, ['revision' => 1, 'value' => 'javascript:alert(1)'])->assertUnprocessable()->assertJsonValidationErrors('value');
    $this->putJson($url, ['revision' => 1, 'value' => null])->assertOk()->assertJsonPath('value_text', null);
});

test('ratings save one to five stars and can be cleared', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Bewertung', 'type' => 'rating'])->assertRedirect()->assertSessionHasNoErrors();
    $property = $collection->properties()->where('type', 'rating')->sole();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $url = route('collections.cells.update', [$workspace, $collection, $article, $property]);
    $this->putJson($url, ['revision' => 0, 'value' => 5])->assertOk();
    expect((int) $article->propertyValues()->sole()->value_number)->toBe(5);
    foreach ([0, 6, 2.5] as $invalid) {
        $this->putJson($url, ['revision' => 1, 'value' => $invalid])->assertUnprocessable()->assertJsonValidationErrors('value');
    }
    $this->putJson($url, ['revision' => 1, 'value' => null])->assertOk()->assertJsonPath('value_number', null);
});

test('duration properties save whole minutes and reject invalid values', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Dauer', 'type' => 'duration'])->assertRedirect()->assertSessionHasNoErrors();
    $property = $collection->properties()->where('type', 'duration')->sole();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $url = route('collections.cells.update', [$workspace, $collection, $article, $property]);
    $this->putJson($url, ['revision' => 0, 'value' => 90])->assertOk();
    expect((int) $article->propertyValues()->sole()->value_number)->toBe(90);
    foreach ([-1, 1.5, 6000000] as $invalid) {
        $this->putJson($url, ['revision' => 1, 'value' => $invalid])->assertUnprocessable()->assertJsonValidationErrors('value');
    }
    $this->putJson($url, ['revision' => 1, 'value' => null])->assertOk()->assertJsonPath('value_number', null);
});

test('person properties only assign workspace members and expose their names', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $member = User::factory()->create(['name' => 'Mitglied']);
    $outsider = User::factory()->create(['name' => 'Außenstehend']);
    $workspace->members()->attach($member, ['role' => 'viewer']);
    $this->actingAs($editor)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Person', 'type' => 'person'])->assertRedirect()->assertSessionHasNoErrors();
    $property = $collection->properties()->where('type', 'person')->sole();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $url = route('collections.cells.update', [$workspace, $collection, $article, $property]);
    $this->putJson($url, ['revision' => 0, 'value' => $member->id])->assertOk()->assertJsonPath('person.name', 'Mitglied');
    $this->putJson($url, ['revision' => 1, 'value' => $outsider->id])->assertUnprocessable();
    expect($article->propertyValues()->sole()->value_user_id)->toBe($member->id);
    $this->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn ($page) => $page->where('entries.0.property_values.0.person.name', 'Mitglied')->where('properties.0.people', fn ($people) => collect($people)->contains('id', $member->id) && ! collect($people)->contains('id', $outsider->id)));
    $this->get(route('articles.show', [$workspace, $article]))->assertInertia(fn ($page) => $page->where('propertyInspector.entry.property_values.0.person.name', 'Mitglied'));
    $this->putJson($url, ['revision' => 1, 'value' => null])->assertOk()->assertJsonPath('value_user_id', null);
    $this->actingAs($member)->putJson($url, ['revision' => 2, 'value' => $editor->id])->assertForbidden();
});

test('creates automatic collection properties and prevents editing their values', function () {
    [$editor, $workspace, $collection] = tableWorkspace();
    $article = Article::factory()->for($workspace)->create(['collection_id' => $collection->id, 'title' => 'Beispiel']);
    $content = [['type' => 'p', 'children' => [['text' => 'Ein paar Wörter.']]]];
    $article->document()->create(['content' => $content]);
    $this->actingAs($editor);

    foreach (['created_time', 'last_edited_time', 'word_count', 'reading_time'] as $type) {
        $this->post(route('collections.properties.store', [$workspace, $collection]), ['name' => $type, 'type' => $type])->assertRedirect();
        $property = $collection->properties()->where('type', $type)->sole();
        $this->putJson(route('collections.cells.update', [$workspace, $collection, $article, $property]), ['revision' => 0, 'value' => 'manipuliert'])->assertUnprocessable();
        $this->assertDatabaseMissing('property_values', ['article_id' => $article->id, 'property_id' => $property->id]);
    }

    $this->get(route('collections.show', [$workspace, $collection]))->assertOk()
        ->assertInertia(fn ($page) => $page->where('entries.0.document.content', $content));
    $this->get(route('articles.show', [$workspace, $article]))->assertOk()
        ->assertInertia(fn ($page) => $page->where('propertyInspector.entry.document.content', $content));
});
