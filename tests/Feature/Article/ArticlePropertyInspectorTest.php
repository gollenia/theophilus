<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Inertia\Testing\AssertableInertia as Assert;

test('shows all collection properties and calculated values for an editor', function () {
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($user, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Sammlung']);
    $number = $collection->properties()->create(['name' => 'Zahl', 'key' => 'zahl', 'type' => 'number']);
    $formula = $collection->properties()->create(['name' => 'Formel', 'key' => 'formel', 'type' => 'formula', 'position' => 1]);
    $formula->formula()->forceCreate(['expression' => "prop($number->id) * 2", 'result_type' => 'auto']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $article->propertyValues()->forceCreate(['property_id' => $number->id, 'value_number' => 4]);
    $this->actingAs($user)->get(route('articles.show', [$workspace, $article]))->assertOk()->assertInertia(fn (Assert $page) => $page->where('propertyInspector.canEdit', true)->where('propertyInspector.properties.0.id', $number->id)->where('propertyInspector.properties.1.id', $formula->id)->where("propertyInspector.entry.formula_results.$formula->id.value", 8));
});

test('viewers see properties without edit permission and regular articles have no properties', function () {
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $collection = $workspace->collections()->create(['name' => 'Sammlung']);
    $collection->properties()->create(['name' => 'Text', 'key' => 'text', 'type' => 'text']);
    $entry = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $plain = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Seite']);
    $this->actingAs($user)->get(route('articles.show', [$workspace, $entry]))->assertOk()->assertInertia(fn (Assert $page) => $page->where('propertyInspector.canEdit', false)->has('propertyInspector.properties', 1));
    $this->actingAs($user)->get(route('articles.show', [$workspace, $plain]))->assertOk()->assertInertia(fn (Assert $page) => $page->where('propertyInspector', null));
});

test('includes empty and hidden properties alongside filled values', function () {
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($user, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Sammlung']);
    $filled = $collection->properties()->create(['name' => 'Gefüllt', 'key' => 'filled', 'type' => 'text', 'position' => 0]);
    $empty = $collection->properties()->create(['name' => 'Leer', 'key' => 'empty', 'type' => 'number', 'position' => 1]);
    $hidden = $collection->properties()->create(['name' => 'Ausgeblendet', 'key' => 'hidden', 'type' => 'date', 'position' => 2]);
    $entry = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $entry->propertyValues()->forceCreate(['property_id' => $filled->id, 'value_text' => 'Wert']);
    $view = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Tabelle', 'presentation_type' => 'table', 'query_definition' => ['sorts' => []]]);
    $view->columns()->create(['property_id' => $filled->id, 'position' => 0]);
    $view->columns()->create(['property_id' => $empty->id, 'position' => 1]);
    $this->actingAs($user)->get(route('articles.show', [$workspace, $entry]))->assertOk()->assertInertia(fn (Assert $page) => $page->has('propertyInspector.properties', 3)->where('propertyInspector.properties.0.id', $filled->id)->where('propertyInspector.properties.1.id', $empty->id)->where('propertyInspector.properties.2.id', $hidden->id)->has('propertyInspector.entry.property_values', 1));
});

test('print view includes current property values and formulas for collection entries', function () {
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $collection = $workspace->collections()->create(['name' => 'Sammlung']);
    $number = $collection->properties()->create(['name' => 'Zahl', 'key' => 'zahl', 'type' => 'number']);
    $formula = $collection->properties()->create(['name' => 'Formel', 'key' => 'formel', 'type' => 'formula', 'position' => 1]);
    $formula->formula()->forceCreate(['expression' => "prop($number->id) * 2", 'result_type' => 'auto']);
    $entry = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $entry->propertyValues()->forceCreate(['property_id' => $number->id, 'value_number' => 4]);

    $this->actingAs($user)->get(route('articles.print', [$workspace, $entry]))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('propertyInspector.canEdit', false)
        ->where('propertyInspector.properties.0.id', $number->id)
        ->where("propertyInspector.entry.formula_results.$formula->id.value", 8));
});

test('preserves the selected property and presentation when saving a property block', function () {
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($user, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Sammlung']);
    $property = $collection->properties()->create(['name' => 'Status', 'key' => 'status', 'type' => 'text']);
    $entry = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $entry->document()->create(['content' => [], 'content_version' => 1]);
    $content = [['type' => 'property_block', 'propertyId' => $property->id, 'display' => 'card', 'children' => [['text' => '']]]];

    $this->actingAs($user)->patchJson(route('articles.update', [$workspace, $entry]), ['content' => $content, 'content_version' => 1])->assertOk();
    expect($entry->document->fresh()->content)->toBe($content);
    $this->get(route('articles.print', [$workspace, $entry]))->assertOk()->assertInertia(fn (Assert $page) => $page->where('content', $content));
});
