<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;

beforeEach(function () {
    $this->editor = User::factory()->create();
    $this->workspace = Workspace::factory()->create(['name' => 'Team', 'slug' => 'team']);
    $this->workspace->members()->attach($this->editor, ['role' => 'editor']);
    $this->collection = $this->workspace->collections()->create(['name' => 'Veranstaltungen']);
    $this->article = Article::factory()->create(['workspace_id' => $this->workspace->id, 'collection_id' => $this->collection->id, 'title' => 'Freizeit']);
    $this->store = route('collections.properties.store', [$this->workspace, $this->collection]);
    $this->calendar = route('calendar.entries', ['start' => '2027-03-28', 'end' => '2027-03-30', 'timezone' => 'Europe/Vienna']);
    $this->actingAs($this->editor);
});

test('date properties opt into the main calendar independently and follow the current cell values', function () {
    $this->post($this->store, ['name' => 'Beginn', 'type' => 'date'])->assertSessionHasNoErrors();
    $first = $this->collection->properties()->sole();
    $cell = route('collections.cells.update', [$this->workspace, $this->collection, $this->article, $first]);
    $this->putJson($cell, ['revision' => 0, 'value' => '2027-03-28'])->assertOk();
    $this->getJson($this->calendar)->assertJsonCount(0, 'entries');

    $first->update(['configuration' => ['icon' => 'CalendarDays']]);
    $update = route('collections.properties.update', [$this->workspace, $this->collection, $first]);
    $this->patchJson($update, ['name' => 'Beginn', 'show_in_calendar' => true])->assertOk()->assertJsonPath('configuration.icon', 'CalendarDays');
    $this->patchJson($update, ['name' => 'Start'])->assertOk()->assertJsonPath('configuration.show_in_calendar', true);
    $this->getJson($this->calendar)->assertOk()->assertJsonCount(1, 'entries')->assertJsonFragment([
        'title' => 'Freizeit', 'type' => 'collection_date', 'start' => '2027-03-28', 'end' => '2027-03-29', 'allDay' => true,
        'url' => route('articles.show', [$this->workspace, $this->article], false),
    ]);

    $this->post($this->store, ['name' => 'Ende', 'type' => 'date', 'show_in_calendar' => true])->assertSessionHasNoErrors();
    $second = $this->collection->properties()->where('name', 'Ende')->sole();
    $this->putJson(route('collections.cells.update', [$this->workspace, $this->collection, $this->article, $second]), ['revision' => 0, 'value' => '2027-03-28'])->assertOk();
    $events = $this->getJson($this->calendar)->assertJsonCount(2, 'entries')->json('entries');
    expect($events[0]['id'])->not->toBe($events[1]['id']);
    $this->patchJson($update, ['name' => 'Start', 'show_in_calendar' => false])->assertOk();
    $this->getJson($this->calendar)->assertJsonCount(1, 'entries');
    $this->patchJson($update, ['name' => 'Start', 'show_in_calendar' => true])->assertOk();
    $this->putJson($cell, ['revision' => 1, 'value' => '2027-03-30'])->assertOk();
    $this->getJson($this->calendar)->assertJsonCount(1, 'entries');
    $this->putJson($cell, ['revision' => 2, 'value' => null])->assertOk();
    $this->getJson($this->calendar)->assertJsonCount(1, 'entries');
});

test('collection dates are visible only to workspace members and exclude archived collections and deleted entries', function () {
    $property = $this->collection->properties()->create(['name' => 'Start', 'type' => 'date', 'key' => 'start', 'configuration' => ['show_in_calendar' => true]]);
    $this->article->propertyValues()->forceCreate(['property_id' => $property->id, 'value_date' => '2027-03-29']);
    $viewer = User::factory()->create();
    $this->actingAs($viewer)->getJson($this->calendar)->assertJsonCount(0, 'entries');
    $this->workspace->members()->attach($viewer, ['role' => 'viewer']);
    $this->getJson($this->calendar)->assertJsonCount(1, 'entries');
    $this->patchJson(route('collections.properties.update', [$this->workspace, $this->collection, $property]), ['name' => 'Start', 'show_in_calendar' => false])->assertForbidden();
    $this->collection->update(['archived_at' => now()]);
    $this->getJson($this->calendar)->assertJsonCount(0, 'entries');
    $this->collection->update(['archived_at' => null]);
    $this->article->delete();
    $this->getJson($this->calendar)->assertJsonCount(0, 'entries');
});

test('calendar option is limited to regular date properties', function () {
    $this->postJson($this->store, ['name' => 'Historisch', 'type' => 'historical_date', 'show_in_calendar' => true])->assertJsonValidationErrors('show_in_calendar');
    $property = $this->collection->properties()->create(['name' => 'Text', 'type' => 'text', 'key' => 'text']);
    $this->patchJson(route('collections.properties.update', [$this->workspace, $this->collection, $property]), ['name' => 'Text', 'show_in_calendar' => true])->assertJsonValidationErrors('show_in_calendar');
});
