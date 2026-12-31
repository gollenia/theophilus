<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

function availableViewsFixture(string $role = 'editor'): array
{
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($user, ['role' => $role]);
    $collection = $workspace->collections()->create(['name' => 'Test']);
    $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Tabelle', 'presentation_type' => 'table', 'query_definition' => ['sorts' => []]]);

    return [$user, $workspace, $collection];
}

test('only the table is available until cards are added to the collection', function () {
    [$user, $workspace, $collection] = availableViewsFixture();
    $this->actingAs($user)->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn (Assert $page) => $page->where('availableViews', ['table']));
    $url = route('collections.view.store', [$workspace, $collection]);
    $this->actingAs($user)->postJson($url, ['presentation_type' => 'cards'])->assertOk()->assertJsonPath('presentation_type', 'cards');
    $this->actingAs($user)->postJson($url, ['presentation_type' => 'cards'])->assertOk();
    expect($collection->views()->where('presentation_type', 'cards')->count())->toBe(1);
    $this->actingAs($user)->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn (Assert $page) => $page->where('availableViews', ['table', 'cards']));
});

test('adds the list once and exposes its localized name and icon', function () {
    [$user, $workspace, $collection] = availableViewsFixture();
    $url = route('collections.view.store', [$workspace, $collection]);
    $this->actingAs($user)->postJson($url, ['presentation_type' => 'list'])->assertOk()->assertJsonPath('name', __('collections.list'));
    $this->postJson($url, ['presentation_type' => 'list'])->assertOk();
    expect($collection->views()->where('presentation_type', 'list')->count())->toBe(1);
    $this->patchJson(route('collections.view.icon', [$workspace, $collection]), ['presentation_type' => 'list', 'icon_type' => 'emoji', 'icon' => '📌'])->assertOk();
    $this->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->where('availableViews', ['table', 'list'])
        ->where('viewIcons.list.icon', '📌'));
});

test('viewers and outsiders cannot add a collection view', function (bool $outsider) {
    [$user, $workspace, $collection] = availableViewsFixture('viewer');
    if ($outsider) {
        $user = User::factory()->create();
    }
    $this->actingAs($user)->postJson(route('collections.view.store', [$workspace, $collection]), ['presentation_type' => 'cards'])->assertForbidden();
    expect($collection->views()->where('presentation_type', 'cards')->count())->toBe(0);
})->with([false, true]);

test('rejects unsupported view types and collections from other workspaces', function () {
    [$user, $workspace, $collection] = availableViewsFixture();
    $this->actingAs($user)->postJson(route('collections.view.store', [$workspace, $collection]), ['presentation_type' => 'unknown'])->assertUnprocessable()->assertJsonValidationErrors('presentation_type');
    $other = Workspace::query()->create(['name' => 'Andere', 'slug' => 'andere']);
    $this->actingAs($user)->postJson(route('collections.view.store', [$other, $collection]), ['presentation_type' => 'cards'])->assertNotFound();
});

test('reuses an archived card view', function () {
    [$user, $workspace, $collection] = availableViewsFixture();
    $cards = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Karten', 'presentation_type' => 'cards', 'archived_at' => now()]);
    $this->actingAs($user)->postJson(route('collections.view.store', [$workspace, $collection]), ['presentation_type' => 'cards'])->assertOk()->assertJsonPath('id', $cards->id);
    expect($cards->fresh()->archived_at)->toBeNull();
});

test('previously stored feeds are hidden without exposing or changing entry content', function () {
    [$user, $workspace, $collection] = availableViewsFixture();
    $feed = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Feed', 'presentation_type' => 'feed']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $document = $article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Inhalt']]]]]);

    $this->actingAs($user)->postJson(route('collections.view.store', [$workspace, $collection]), ['presentation_type' => 'feed'])->assertUnprocessable()->assertJsonValidationErrors('presentation_type');
    $this->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn (Assert $page) => $page->where('availableViews', ['table'])->missing('entries.0.feed_excerpt')->missing('entries.0.document')->missing('viewNames.feed')->missing('viewIcons.feed'));
    $this->assertModelExists($feed);
    $this->assertModelExists($document);
});

test('viewers cannot add a board', function () {
    [$user, $workspace, $collection] = availableViewsFixture('viewer');
    $this->actingAs($user)->postJson(route('collections.view.store', [$workspace, $collection]), ['presentation_type' => 'board'])->assertForbidden();
});

test('removes an additional view without deleting entries and can restore its settings', function (string $type) {
    [$user, $workspace, $collection] = availableViewsFixture();
    $view = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => $type, 'presentation_type' => $type, 'settings' => ['example' => 'preserved']]);
    $entry = $collection->articles()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Eintrag']);

    $this->actingAs($user)->deleteJson(route('collections.view.destroy', [$workspace, $collection]), ['presentation_type' => $type])->assertOk();
    expect($view->fresh()->archived_at)->not->toBeNull();
    $this->assertModelExists($entry);
    $this->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn (Assert $page) => $page->where('availableViews', ['table']));
    $this->postJson(route('collections.view.store', [$workspace, $collection]), ['presentation_type' => $type])->assertOk()->assertJsonPath('id', $view->id);
    expect($view->fresh()->settings)->toBe(['example' => 'preserved']);
})->with(['cards', 'board', 'timeline', 'map', 'calendar', 'gantt', 'list']);

test('rejects deleting the table and unsupported or missing view types', function (?string $type) {
    [$user, $workspace, $collection] = availableViewsFixture();

    $this->actingAs($user)->deleteJson(route('collections.view.destroy', [$workspace, $collection]), ['presentation_type' => $type])->assertUnprocessable()->assertJsonValidationErrors('presentation_type');
    expect($collection->views()->where('presentation_type', 'table')->whereNull('archived_at')->exists())->toBeTrue();
})->with(['table', 'invalid', null]);

test('viewers and outsiders cannot remove a view', function (bool $outsider) {
    [$user, $workspace, $collection] = availableViewsFixture('viewer');
    $view = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Board', 'presentation_type' => 'board']);
    if ($outsider) {
        $user = User::factory()->create();
    }

    $this->actingAs($user)->deleteJson(route('collections.view.destroy', [$workspace, $collection]), ['presentation_type' => 'board'])->assertForbidden();
    expect($view->fresh()->archived_at)->toBeNull();
})->with([false, true]);

test('cannot remove a view through another workspace or remove a missing view', function () {
    [$user, $workspace, $collection] = availableViewsFixture();
    $other = Workspace::query()->create(['name' => 'Andere', 'slug' => 'andere']);

    $this->actingAs($user)->deleteJson(route('collections.view.destroy', [$other, $collection]), ['presentation_type' => 'board'])->assertNotFound();
    $this->deleteJson(route('collections.view.destroy', [$workspace, $collection]), ['presentation_type' => 'board'])->assertNotFound();
});

test('renames a view and exposes the saved name on the collection', function (string $type) {
    [$user, $workspace, $collection] = availableViewsFixture();
    if ($type !== 'table') {
        $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Vorher', 'presentation_type' => $type]);
    }

    $this->actingAs($user)->patchJson(route('collections.view.rename', [$workspace, $collection]), ['presentation_type' => $type, 'name' => 'Meine Ansicht'])->assertOk()->assertJsonPath('name', 'Meine Ansicht');
    expect($collection->views()->where('presentation_type', $type)->firstOrFail()->name)->toBe('Meine Ansicht');
    $this->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn (Assert $page) => $page->where("viewNames.$type", 'Meine Ansicht'));
})->with(['table', 'cards', 'board', 'timeline', 'map', 'calendar', 'gantt', 'list', 'matching']);

test('rejects invalid view names and types', function (array $data, string $field) {
    [$user, $workspace, $collection] = availableViewsFixture();

    $this->actingAs($user)->patchJson(route('collections.view.rename', [$workspace, $collection]), $data)->assertUnprocessable()->assertJsonValidationErrors($field);
    expect($collection->views()->where('presentation_type', 'table')->firstOrFail()->name)->toBe('Tabelle');
})->with([
    [['presentation_type' => 'table', 'name' => ''], 'name'],
    [['presentation_type' => 'table', 'name' => str_repeat('a', 256)], 'name'],
    [['presentation_type' => 'unknown', 'name' => 'Name'], 'presentation_type'],
]);

test('rejects unauthorized or invalid collection view renames', function () {
    [$user, $workspace, $collection] = availableViewsFixture('viewer');
    $other = Workspace::query()->create(['name' => 'Andere', 'slug' => 'andere']);
    $url = route('collections.view.rename', [$workspace, $collection]);

    $this->actingAs($user)->patchJson($url, ['presentation_type' => 'table', 'name' => 'Name'])->assertForbidden();
    $workspace->members()->updateExistingPivot($user, ['role' => 'editor']);
    $this->patchJson(route('collections.view.rename', [$other, $collection]), ['presentation_type' => 'table', 'name' => 'Name'])->assertNotFound();
    $this->patchJson($url, ['presentation_type' => 'cards', 'name' => 'Name'])->assertNotFound();
    expect($collection->views()->where('presentation_type', 'table')->firstOrFail()->name)->toBe('Tabelle');
});

test('cannot rename an archived view and retains its name when restored', function () {
    [$user, $workspace, $collection] = availableViewsFixture();
    $view = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Mein Board', 'presentation_type' => 'board', 'archived_at' => now()]);

    $this->actingAs($user)->patchJson(route('collections.view.rename', [$workspace, $collection]), ['presentation_type' => 'board', 'name' => 'Anders'])->assertNotFound();
    $this->postJson(route('collections.view.store', [$workspace, $collection]), ['presentation_type' => 'board'])->assertOk()->assertJsonPath('name', 'Mein Board');
    expect($view->fresh()->archived_at)->toBeNull();
});

test('saves a view icon and exposes it to the collection', function (string $type, string $iconType, string $icon) {
    [$user, $workspace, $collection] = availableViewsFixture();
    if ($type !== 'table') {
        $collection->views()->create(['workspace_id' => $workspace->id, 'name' => $type, 'presentation_type' => $type]);
    }

    $this->actingAs($user)->patchJson(route('collections.view.icon', [$workspace, $collection]), ['presentation_type' => $type, 'icon_type' => $iconType, 'icon' => $icon])->assertOk();
    $this->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn (Assert $page) => $page->where("viewIcons.$type.icon", $icon)->where("viewIcons.$type.icon_type", $iconType));
})->with([['table', 'lucide', 'Star'], ['cards', 'emoji', '🗂️'], ['board', 'emoji', '📌'], ['timeline', 'lucide', 'Calendar'], ['map', 'lucide', 'Map'], ['calendar', 'lucide', 'CalendarDays']]);

test('creates and configures a calendar with a date property while preserving other settings', function () {
    [$user, $workspace, $collection] = availableViewsFixture();
    $this->actingAs($user)->postJson(route('collections.view.store', [$workspace, $collection]), ['presentation_type' => 'calendar'])->assertOk()->assertJsonPath('name', 'Kalender');
    $calendar = $collection->views()->where('presentation_type', 'calendar')->sole();
    $calendar->update(['settings' => ['icon' => 'Star', 'icon_type' => 'lucide']]);
    $property = $collection->properties()->create(['name' => 'Datum', 'key' => 'datum', 'type' => 'date']);

    $this->putJson(route('collections.calendar.configure', [$workspace, $collection]), ['property_id' => $property->id])->assertOk();
    expect($calendar->fresh()->settings)->toBe(['icon' => 'Star', 'icon_type' => 'lucide', 'property_id' => $property->id]);
    $this->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn (Assert $page) => $page->where('availableViews', ['table', 'calendar'])->where('calendarView.settings.property_id', $property->id));
});

test('creates a gantt view and saves both date properties while preserving settings', function () {
    [$user, $workspace, $collection] = availableViewsFixture();
    $this->actingAs($user)->postJson(route('collections.view.store', [$workspace, $collection]), ['presentation_type' => 'gantt'])->assertOk()->assertJsonPath('name', 'Gantt');
    $view = $collection->views()->where('presentation_type', 'gantt')->sole();
    $view->update(['settings' => ['icon' => 'Star', 'icon_type' => 'lucide']]);
    $start = $collection->properties()->create(['name' => 'Beginn', 'key' => 'beginn', 'type' => 'date']);
    $end = $collection->properties()->create(['name' => 'Ende', 'key' => 'ende', 'type' => 'date']);
    $url = route('collections.gantt.configure', [$workspace, $collection]);
    $this->putJson($url, ['start_property_id' => $start->id])->assertOk();
    $this->putJson($url, ['end_property_id' => $end->id])->assertOk();
    expect($view->fresh()->settings)->toBe(['icon' => 'Star', 'icon_type' => 'lucide', 'start_property_id' => $start->id, 'end_property_id' => $end->id]);
    $this->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn (Assert $page) => $page->where('availableViews', ['table', 'gantt'])->where('ganttView.settings.start_property_id', $start->id)->where('ganttView.settings.end_property_id', $end->id));
});

test('rejects unauthorized, foreign and invalid gantt date settings', function () {
    [$user, $workspace, $collection] = availableViewsFixture('viewer');
    $view = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Gantt', 'presentation_type' => 'gantt']);
    $date = $collection->properties()->create(['name' => 'Datum', 'key' => 'datum', 'type' => 'date']);
    $text = $collection->properties()->create(['name' => 'Text', 'key' => 'text', 'type' => 'text']);
    $other = $workspace->collections()->create(['name' => 'Andere']);
    $foreign = $other->properties()->create(['name' => 'Datum', 'key' => 'datum', 'type' => 'date']);
    $url = route('collections.gantt.configure', [$workspace, $collection]);
    $this->actingAs($user)->putJson($url, ['start_property_id' => $date->id])->assertForbidden();
    $workspace->members()->updateExistingPivot($user, ['role' => 'editor']);
    $this->putJson($url, ['start_property_id' => $text->id])->assertUnprocessable();
    $this->putJson($url, ['start_property_id' => $date->id, 'end_property_id' => $foreign->id])->assertUnprocessable();
    $this->putJson($url, [])->assertUnprocessable()->assertJsonValidationErrors(['start_property_id', 'end_property_id']);
    expect($view->fresh()->settings)->toBeNull();
});

test('rejects unauthorized and invalid calendar configuration', function () {
    [$user, $workspace, $collection] = availableViewsFixture('viewer');
    $calendar = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Kalender', 'presentation_type' => 'calendar']);
    $date = $collection->properties()->create(['name' => 'Datum', 'key' => 'datum', 'type' => 'date']);
    $text = $collection->properties()->create(['name' => 'Text', 'key' => 'text', 'type' => 'text']);
    $other = $workspace->collections()->create(['name' => 'Andere']);
    $foreign = $other->properties()->create(['name' => 'Datum', 'key' => 'datum', 'type' => 'date']);
    $url = route('collections.calendar.configure', [$workspace, $collection]);

    $this->actingAs($user)->putJson($url, ['property_id' => $date->id])->assertForbidden();
    $workspace->members()->updateExistingPivot($user, ['role' => 'editor']);
    $this->putJson($url, ['property_id' => $text->id])->assertUnprocessable();
    $this->putJson($url, ['property_id' => $foreign->id])->assertUnprocessable();
    $this->putJson($url, [])->assertUnprocessable()->assertJsonValidationErrors('property_id');
    expect($calendar->fresh()->settings)->toBeNull();
});

test('configures a map with a location property while preserving its icon', function () {
    [$user, $workspace, $collection] = availableViewsFixture();
    $map = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Karte', 'presentation_type' => 'map', 'settings' => ['icon' => 'Map', 'icon_type' => 'lucide']]);
    $property = $collection->properties()->create(['name' => 'Ort', 'key' => 'ort', 'type' => 'location']);

    $this->actingAs($user)->putJson(route('collections.map.configure', [$workspace, $collection]), ['property_id' => $property->id])->assertOk();
    expect($map->fresh()->settings)->toBe(['icon' => 'Map', 'icon_type' => 'lucide', 'property_id' => $property->id]);
    $this->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn (Assert $page) => $page->where('mapView.settings.property_id', $property->id));
});

test('rejects invalid or unauthorized map configuration', function () {
    [$user, $workspace, $collection] = availableViewsFixture('viewer');
    $map = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Karte', 'presentation_type' => 'map']);
    $property = $collection->properties()->create(['name' => 'Text', 'key' => 'text', 'type' => 'text']);
    $other = $workspace->collections()->create(['name' => 'Andere']);
    $foreign = $other->properties()->create(['name' => 'Ort', 'key' => 'ort', 'type' => 'location']);
    $url = route('collections.map.configure', [$workspace, $collection]);

    $this->actingAs($user)->putJson($url, ['property_id' => $property->id])->assertForbidden();
    $workspace->members()->updateExistingPivot($user, ['role' => 'editor']);
    $this->putJson($url, ['property_id' => $property->id])->assertUnprocessable();
    $this->putJson($url, ['property_id' => $foreign->id])->assertUnprocessable();
    $this->putJson($url, [])->assertUnprocessable()->assertJsonValidationErrors('property_id');
    expect($map->fresh()->settings)->toBeNull();
});

test('configures the timeline with a date or number property and preserves other settings', function (string $type) {
    [$user, $workspace, $collection] = availableViewsFixture();
    $timeline = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Timeline', 'presentation_type' => 'timeline', 'settings' => ['icon' => 'Star', 'icon_type' => 'lucide']]);
    $property = $collection->properties()->create(['name' => 'Sortierung', 'key' => 'sortierung', 'type' => $type]);

    $this->actingAs($user)->putJson(route('collections.timeline.configure', [$workspace, $collection]), ['property_id' => $property->id])->assertOk();
    expect($timeline->fresh()->settings)->toBe(['icon' => 'Star', 'icon_type' => 'lucide', 'property_id' => $property->id]);
    $this->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn (Assert $page) => $page->where('timelineView.settings.property_id', $property->id));
})->with(['date', 'number']);

test('rejects timeline configuration for viewers, foreign properties and unsupported types', function () {
    [$user, $workspace, $collection] = availableViewsFixture('viewer');
    $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Timeline', 'presentation_type' => 'timeline']);
    $property = $collection->properties()->create(['name' => 'Text', 'key' => 'text', 'type' => 'text']);
    $other = $workspace->collections()->create(['name' => 'Andere']);
    $foreign = $other->properties()->create(['name' => 'Datum', 'key' => 'datum', 'type' => 'date']);
    $url = route('collections.timeline.configure', [$workspace, $collection]);

    $this->actingAs($user)->putJson($url, ['property_id' => $property->id])->assertForbidden();
    $workspace->members()->updateExistingPivot($user, ['role' => 'editor']);
    $this->putJson($url, ['property_id' => $property->id])->assertUnprocessable();
    $this->putJson($url, ['property_id' => $foreign->id])->assertUnprocessable();
    $this->putJson($url, [])->assertUnprocessable()->assertJsonValidationErrors('property_id');
    expect($collection->views()->where('presentation_type', 'timeline')->firstOrFail()->settings)->toBeNull();
});

test('rejects invalid or unauthorized view icon changes', function () {
    [$user, $workspace, $collection] = availableViewsFixture('viewer');
    $url = route('collections.view.icon', [$workspace, $collection]);
    $this->actingAs($user)->patchJson($url, ['presentation_type' => 'table', 'icon_type' => 'lucide', 'icon' => 'Star'])->assertForbidden();
    $workspace->members()->updateExistingPivot($user, ['role' => 'editor']);
    $this->patchJson($url, ['presentation_type' => 'table', 'icon_type' => 'upload', 'icon' => 'test'])->assertUnprocessable()->assertJsonValidationErrors('icon_type');
    $this->patchJson($url, ['presentation_type' => 'table', 'icon_type' => 'emoji'])->assertUnprocessable()->assertJsonValidationErrors('icon');
    $this->patchJson($url, ['presentation_type' => 'cards', 'icon_type' => 'emoji', 'icon' => '📌'])->assertNotFound();
    $other = Workspace::query()->create(['name' => 'Andere', 'slug' => 'andere']);
    $this->patchJson(route('collections.view.icon', [$other, $collection]), ['presentation_type' => 'table', 'icon_type' => 'emoji', 'icon' => '📌'])->assertNotFound();
    expect($collection->views()->where('presentation_type', 'table')->firstOrFail()->settings)->toBeNull();
});

test('gantt range and scrolling settings are saved and validated', function () {
    [$user, $workspace, $collection] = availableViewsFixture();
    $view = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Gantt', 'presentation_type' => 'gantt', 'settings' => ['icon' => 'Star']]);
    $url = route('collections.gantt.configure', [$workspace, $collection]);
    $this->actingAs($user)->putJson($url, ['range_start' => '2026-01-01', 'range_end' => '2026-12-31', 'visible_months' => 3, 'initial_position' => 'today'])->assertOk();
    expect($view->fresh()->settings)->toMatchArray(['icon' => 'Star', 'range_start' => '2026-01-01', 'range_end' => '2026-12-31', 'visible_months' => 3, 'initial_position' => 'today']);
    $this->putJson($url, ['range_start' => '2027-01-01'])->assertUnprocessable()->assertJsonValidationErrors('range_end');
    $this->putJson($url, ['visible_months' => 2])->assertUnprocessable()->assertJsonValidationErrors('visible_months');
    $this->putJson($url, ['range_end' => '2026-02-30'])->assertUnprocessable()->assertJsonValidationErrors('range_end');
    $this->putJson($url, ['range_start' => null, 'range_end' => null, 'visible_months' => null, 'initial_position' => 'start'])->assertOk();
    expect($view->fresh()->settings)->toMatchArray(['range_start' => null, 'range_end' => null, 'visible_months' => null, 'initial_position' => 'start']);
});

test('historical date properties are accepted for gantt views', function () {
    [$user, $workspace, $collection] = availableViewsFixture();
    $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Gantt', 'presentation_type' => 'gantt']);
    $property = $collection->properties()->create(['name' => 'Datierung', 'key' => 'datierung', 'type' => 'historical_date']);
    $this->actingAs($user)->putJson(route('collections.gantt.configure', [$workspace, $collection]), ['start_property_id' => $property->id, 'end_property_id' => $property->id, 'visible_months' => 12000])->assertOk();
    $this->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn (Assert $page) => $page->where('ganttView.settings.start_property_id', $property->id)->where('ganttView.settings.visible_months', 12000));
});

test('collection dashboards keep their own widgets, layout and icon across archival', function () {
    [$user, $workspace, $collection] = availableViewsFixture();
    $args = [$workspace, $collection];
    $url = route('collections.dashboard.show', $args);
    $view = ['presentation_type' => 'dashboard'];
    $this->actingAs($user)->getJson($url)->assertNotFound();
    $this->postJson(route('collections.view.store', $args), $view)->assertOk();
    $this->patchJson(route('collections.view.rename', $args), $view + ['name' => 'Training'])->assertOk();
    $this->patchJson(route('collections.view.icon', $args), $view + ['icon_type' => 'emoji', 'icon' => '🏋️'])->assertOk();
    $this->get(route('collections.show', $args))->assertInertia(fn (Assert $page) => $page
        ->where('availableViews', ['table', 'dashboard'])->where('viewNames.dashboard', 'Training')->missing('dashboardTables'));
    $other = $workspace->collections()->create(['name' => 'Gewicht']);
    foreach ([$collection, $other] as $source) {
        Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $source->id, 'title' => $source->name]);
    }
    $widget = ['id' => fake()->uuid(), 'type' => 'metric', 'collection_id' => $other->id, 'metric' => ['aggregation' => 'count'], 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 16];
    $this->putJson($url, ['widgets' => [$widget]])->assertOk();
    $this->putJson(route('collections.dashboard.layout', $args), ['full_width' => false])->assertOk();
    $this->deleteJson(route('collections.view.destroy', $args), $view)->assertOk();
    $this->getJson($url)->assertNotFound();
    $this->putJson($url, ['widgets' => []])->assertNotFound();
    $this->postJson(route('collections.view.store', $args), $view)->assertOk()->assertJsonPath('settings.icon', '🏋️');
    $this->getJson($url)->assertOk()->assertJsonPath('dashboard.0.collection_id', $other->id)
        ->assertJsonPath('dashboardFullWidth', false)->assertJsonCount(1, 'dashboardTables')
        ->assertJsonPath("dashboardTables.{$other->id}.count", 1)
        ->assertJsonCount(0, "dashboardTables.{$other->id}.entries");
    $this->getJson($url.'?dashboard_preview='.$collection->id)->assertJsonCount(1, 'dashboardTables')
        ->assertJsonPath("dashboardTables.{$collection->id}.entries.0.title", $collection->name);
    expect($workspace->fresh()->dashboard ?? [])->toBe([]);
});

test('collection dashboards enforce workspace permissions and keep recent visits personal', function () {
    [$editor, $workspace, $collection] = availableViewsFixture();
    $args = [$workspace, $collection];
    $url = route('collections.dashboard.show', $args);
    $this->actingAs($editor)->postJson(route('collections.view.store', $args), ['presentation_type' => 'dashboard'])->assertOk();
    $other = Workspace::query()->create(['name' => 'Other', 'slug' => 'other']);
    $outside = $other->collections()->create(['name' => 'Other']);
    $widget = ['id' => fake()->uuid(), 'type' => 'collection_table', 'collection_id' => $outside->id, 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 16];
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
    $this->getJson($url.'?dashboard_preview='.$outside->id)->assertJsonCount(0, 'dashboardTables');
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Visit']);
    DB::table('article_visits')->insert(['user_id' => $editor->id, 'article_id' => $article->id, 'visited_at' => now()]);
    $this->getJson($url)->assertJsonCount(0, 'recentArticles');
    $this->putJson($url, ['widgets' => [['type' => 'recent', 'id' => fake()->uuid(), 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 16]]])->assertOk();
    $this->getJson($url)->assertJsonCount(1, 'recentArticles');
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $this->actingAs($viewer)->getJson($url)->assertOk()->assertJsonCount(0, 'recentArticles');
    $this->putJson($url, ['widgets' => []])->assertForbidden();
    $this->putJson(route('collections.dashboard.layout', $args), ['full_width' => true])->assertForbidden();
    $this->actingAs(User::factory()->create())->getJson($url)->assertForbidden();
});
