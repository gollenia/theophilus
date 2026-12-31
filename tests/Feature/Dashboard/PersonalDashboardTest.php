<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

function personalWidget(string $type, array $fields = []): array
{
    return ['id' => (string) Str::uuid(), 'type' => $type, 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 16, 'grid_version' => 2, ...$fields];
}

test('personal dashboards save independently filtered pie slices', function () {
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Eins', 'slug' => 'eins']);
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $collection = $workspace->collections()->create(['name' => 'Berge']);
    $height = $collection->properties()->create(['name' => 'Höhe', 'key' => 'height', 'type' => 'number']);
    $widget = personalWidget('chart', ['collection_id' => $collection->id, 'chart' => [
        'chart_type' => 'pie', 'orientation' => 'vertical', 'category' => ['property_id' => null, 'date_interval' => null],
        'series' => [['property_id' => null, 'aggregation' => 'count', 'label' => 'Anzahl']],
        'sort' => ['by' => 'category', 'direction' => 'asc'], 'limit' => null, 'show_legend' => true, 'show_grid' => true,
        'pie' => ['mode' => 'custom', 'range_property_id' => null, 'ranges' => [], 'slices' => [
            ['id' => (string) Str::uuid(), 'label' => '3000er', 'filters' => [['field' => (string) $height->id, 'operator' => '>=', 'value' => '3000']]],
        ]],
    ]]);

    $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->where('dashboard.0.chart.pie.slices.0.label', '3000er'));
    $widget['chart']['pie']['slices'][0]['filters'] = [];
    $this->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertUnprocessable();
});

test('personal dashboards persist widget title visibility and reject invalid values', function () {
    $user = User::factory()->create();
    $widget = personalWidget('text', ['show_title' => false]);

    $version = $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk()->json('version');
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->where('dashboard.0.show_title', false));
    $widget['show_title'] = true;
    $this->putJson(route('dashboard.update'), ['version' => $version, 'widgets' => [$widget]])->assertOk();
    $widget['show_title'] = 'invalid';
    $this->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertUnprocessable()->assertJsonValidationErrors('widgets.0.show_title');
    expect($user->fresh()->dashboard[0]['show_title'])->toBeTrue();
});

test('personal dashboards persist widget border settings and reject invalid values', function () {
    $user = User::factory()->create();
    $widget = personalWidget('text', ['text' => 'Notiz', 'show_border' => false]);

    $version = $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk()->json('version');
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->where('dashboard.0.show_border', false));
    $widget['show_border'] = true;
    $this->putJson(route('dashboard.update'), ['version' => $version, 'widgets' => [$widget]])->assertOk();
    expect($user->fresh()->dashboard[0]['show_border'])->toBeTrue();
    $widget['show_border'] = 'invalid';
    $this->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertUnprocessable()->assertJsonValidationErrors('widgets.0.show_border');
    expect($user->fresh()->dashboard[0]['show_border'])->toBeTrue();
});

test('personal dashboards are independent and an empty dashboard stays empty', function () {
    $first = User::factory()->create();
    $second = User::factory()->create();
    $widgets = [personalWidget('workspaces'), personalWidget('text', ['text' => 'Persönlich'])];

    $this->actingAs($first)->putJson(route('dashboard.update'), ['widgets' => $widgets])->assertOk();
    $this->get(route('workspaces.index'))->assertOk()->assertInertia(fn ($page) => $page->where('dashboard', $widgets));
    $this->actingAs($second)->get(route('workspaces.index'))->assertOk()->assertInertia(fn ($page) => $page->where('dashboard.0.type', 'workspaces')->where('dashboard.1.type', 'recent'));
    $this->putJson(route('dashboard.update'), ['widgets' => []])->assertOk();
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->where('dashboard', []));
});

test('personal widgets validate accessible documents and collections across workspaces', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();
    $first = Workspace::factory()->create(['name' => 'Eins', 'slug' => 'eins']);
    $second = Workspace::factory()->create(['name' => 'Zwei', 'slug' => 'zwei']);
    $private = Workspace::factory()->create(['name' => 'Privat', 'slug' => 'privat']);
    $first->members()->attach($user, ['role' => 'viewer']);
    $second->members()->attach($user, ['role' => 'editor']);
    $private->members()->attach($other, ['role' => 'owner']);
    $article = Article::factory()->create(['workspace_id' => $first->id, 'title' => 'Seite']);
    $secret = Article::factory()->create(['workspace_id' => $private->id, 'title' => 'Geheim']);
    $collection = $second->collections()->create(['name' => 'Sammlung']);
    $foreign = $private->collections()->create(['name' => 'Fremd']);
    $widgets = [personalWidget('article', ['article_id' => $article->id]), personalWidget('collection_table', ['collection_id' => $collection->id, 'property_ids' => []])];

    $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => $widgets])->assertOk();
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->where('dashboard', $widgets)->has('dashboardTables.'.$collection->id)->has('dashboardCollections', 1)->has('dashboardArticles', 1));
    $this->get(route('workspaces.index').'?dashboard_preview='.$foreign->id)->assertInertia(fn ($page) => $page->missing('dashboardTables.'.$foreign->id));
    $this->putJson(route('dashboard.update'), ['widgets' => [personalWidget('article', ['article_id' => $secret->id])]])->assertUnprocessable();
    $this->putJson(route('dashboard.update'), ['widgets' => [personalWidget('collection_table', ['collection_id' => $foreign->id, 'property_ids' => []])]])->assertUnprocessable();
    expect($user->fresh()->dashboard)->toBe($widgets);
});

test('recent and new pages respect sharing and removed access across workspaces', function () {
    $user = User::factory()->create();
    $owner = User::factory()->create();
    $first = Workspace::factory()->create(['name' => 'Eins', 'slug' => 'eins']);
    $private = Workspace::factory()->create(['name' => 'Privat', 'slug' => 'privat']);
    $first->members()->attach($user, ['role' => 'viewer']);
    $private->members()->attach($owner, ['role' => 'owner']);
    $article = Article::factory()->create(['workspace_id' => $first->id, 'title' => 'Eigene']);
    $shared = Article::factory()->create(['workspace_id' => $private->id, 'title' => 'Geteilt']);
    $shared->shares()->forceCreate(['invited_by' => $owner->id, 'recipient_user_id' => $user->id, 'recipient_email' => $user->email, 'token_hash' => hash('sha256', 'personal-dashboard'), 'permission' => 'view', 'accepted_at' => now()]);
    foreach ([$article, $shared] as $item) {
        DB::table('article_visits')->insert(['user_id' => $user->id, 'article_id' => $item->id, 'visited_at' => now()]);
    }
    $widget = personalWidget('article', ['article_id' => $shared->id]);

    $version = $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget, personalWidget('recent'), personalWidget('newest')]])->assertOk()->json('version');
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->has('recentArticles', 2)->has('newestArticles', 2));
    $shared->shares()->delete();
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->has('recentArticles', 1)->has('newestArticles', 1)->has('dashboardArticles', 0));
    $widget['x'] = 1;
    $this->putJson(route('dashboard.update'), ['version' => $version, 'widgets' => [$widget]])->assertOk();
    $widget['article_id'] = $shared->id + 1000;
    $this->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertUnprocessable();
});

test('revoked collection access does not expose data or prevent moving an existing widget', function () {
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Eins', 'slug' => 'eins']);
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $collection = $workspace->collections()->create(['name' => 'Sammlung']);
    $widget = personalWidget('collection_table', ['collection_id' => $collection->id, 'property_ids' => []]);

    $version = $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk()->json('version');
    $workspace->members()->detach($user);
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->has('dashboardCollections', 0)->missing('dashboardTables.'.$collection->id));
    $widget['x'] = 1;
    $this->putJson(route('dashboard.update'), ['version' => $version, 'widgets' => [$widget]])->assertOk();
    $widget['property_ids'] = [999];
    $this->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertUnprocessable();
});

test('personal collection widgets reject properties from a different collection', function () {
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Eins', 'slug' => 'eins']);
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $collection = $workspace->collections()->create(['name' => 'Erste']);
    $other = $workspace->collections()->create(['name' => 'Zweite']);
    $property = $other->properties()->create(['name' => 'Fremd', 'key' => 'foreign', 'type' => 'text']);
    $widget = personalWidget('collection_table', ['collection_id' => $collection->id, 'property_ids' => [$property->id]]);

    $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertUnprocessable();
});

test('personal chart widgets load data for their selected accessible collection', function () {
    $user = User::factory()->create();
    $first = Workspace::factory()->create(['name' => 'Eins', 'slug' => 'eins']);
    $second = Workspace::factory()->create(['name' => 'Zwei', 'slug' => 'zwei']);
    $first->members()->attach($user, ['role' => 'viewer']);
    $second->members()->attach($user, ['role' => 'viewer']);
    $collection = $second->collections()->create(['name' => 'Messungen']);
    $widget = personalWidget('chart', ['collection_id' => $collection->id, 'chart' => [
        'chart_type' => 'bar', 'orientation' => 'vertical', 'category' => ['property_id' => null, 'date_interval' => null],
        'series' => [['property_id' => null, 'aggregation' => 'count', 'label' => 'Anzahl']],
        'sort' => ['by' => 'category', 'direction' => 'asc'], 'limit' => null, 'show_legend' => true, 'show_grid' => true,
    ]]);

    $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page
        ->where('dashboard.0.collection_id', $collection->id)
        ->where('dashboardCollections.0.workspace.name', 'Zwei')
        ->has('dashboardTables.'.$collection->id.'.entries'));
});

test('a removed property does not prevent rearranging an existing collection widget', function () {
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Eins', 'slug' => 'eins']);
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $collection = $workspace->collections()->create(['name' => 'Sammlung']);
    $property = $collection->properties()->create(['name' => 'Wert', 'key' => 'value', 'type' => 'text']);
    $widget = personalWidget('collection_table', ['collection_id' => $collection->id, 'property_ids' => [$property->id]]);

    $version = $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk()->json('version');
    $property->delete();
    $widget['x'] = 1;
    $this->putJson(route('dashboard.update'), ['version' => $version, 'widgets' => [$widget]])->assertOk();
});

test('personal dashboards save the hexadecimal converter widget', function () {
    $user = User::factory()->create();
    $widget = personalWidget('hex_converter', ['title' => 'Zahlen', 'show_border' => false]);

    $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.index'))->assertOk()->assertInertia(fn ($page) => $page->where('dashboard.0.type', 'hex_converter')->where('dashboard.0.title', 'Zahlen'));
    expect($user->fresh()->dashboard)->toBe([$widget]);
});

test('personal dashboards save mini calendar widgets', function () {
    $user = User::factory()->create();
    $widget = personalWidget('mini_calendar', ['show_border' => false]);

    $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.index'))->assertOk()->assertInertia(fn ($page) => $page->where('dashboard.0.type', 'mini_calendar'));
    expect($user->fresh()->dashboard)->toBe([$widget]);
});

test('personal dashboards save clock widgets', function () {
    $user = User::factory()->create();
    $widget = personalWidget('clock', ['show_border' => false, 'title' => 'Uhrzeit']);
    $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk();
    expect($user->fresh()->dashboard)->toBe([$widget]);
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->where('dashboard.0.type', 'clock')->where('dashboard.0.title', 'Uhrzeit'));
});

test('personal dashboards save greeting headings with optional names', function () {
    $user = User::factory()->create(['name' => 'Thomas Beispiel']);
    $widget = personalWidget('greeting_heading', ['greeting' => ['show_name' => false]]);
    $url = route('dashboard.update');
    $this->actingAs($user)->putJson($url, ['widgets' => [$widget]])->assertOk();
    expect($user->fresh()->dashboard)->toBe([$widget]);
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->where('dashboard.0.greeting.show_name', false)->where('auth.user.name', 'Thomas Beispiel'));
    $widget['greeting']['show_name'] = 'yes';
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable()->assertJsonValidationErrors('widgets.0.greeting.show_name');
});

test('personal dashboards save weather locations and validate their coordinates', function () {
    $user = User::factory()->create();
    $widget = personalWidget('weather', ['weather' => ['mode' => 'forecast', 'location' => ['name' => 'Wien', 'region' => 'Wien', 'country' => 'Österreich', 'latitude' => 48.2085, 'longitude' => 16.3721]]]);
    $url = route('dashboard.update');
    $this->actingAs($user)->putJson($url, ['widgets' => [$widget]])->assertOk();
    expect($user->fresh()->dashboard)->toBe([$widget]);
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->where('dashboard.0.weather.location.name', 'Wien'));
    $widget['weather']['location']['latitude'] = 91;
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable()->assertJsonValidationErrors('widgets.0.weather.location.latitude');
    $widget['weather']['location']['latitude'] = 48;
    $widget['weather']['mode'] = 'unknown';
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable()->assertJsonValidationErrors('widgets.0.weather.mode');
});

test('personal countdowns use accessible collection data', function () {
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'personal-countdown']);
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $collection = $workspace->collections()->create(['name' => 'Termine']);
    $date = $collection->properties()->create(['name' => 'Datum', 'key' => 'date', 'type' => 'date']);
    $entry = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Termin']);
    $widget = personalWidget('countdown', ['collection_id' => $collection->id, 'countdown' => ['source' => 'collection', 'property_id' => $date->id, 'entry_id' => $entry->id]]);

    $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.index'))->assertOk()->assertInertia(fn ($page) => $page->where('dashboard.0.countdown.entry_id', $entry->id)->has('dashboardTables.'.$collection->id.'.entries'));
    $other = User::factory()->create();
    $this->actingAs($other)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertUnprocessable();
});

test('personal dashboards save bookmark widgets', function () {
    $user = User::factory()->create();
    $widget = personalWidget('bookmarks', ['bookmarks' => [['id' => (string) Str::uuid(), 'url' => 'https://example.com/', 'title' => null, 'icon_type' => 'emoji', 'icon' => '📖']]]);

    $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.index'))->assertOk()->assertInertia(fn ($page) => $page->where('dashboard.0.bookmarks', $widget['bookmarks']));
    expect($user->fresh()->dashboard)->toBe([$widget]);
});

test('personal dashboard maps only use accessible collections', function () {
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Reisen', 'slug' => 'reisen']);
    $collection = $workspace->collections()->create(['name' => 'Orte']);
    $location = $collection->properties()->create(['name' => 'Ort', 'key' => 'ort', 'type' => 'location']);
    $widget = personalWidget('map', ['collection_id' => $collection->id, 'map' => ['property_id' => $location->id]]);
    $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertUnprocessable();
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $this->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->has('dashboardTables.'.$collection->id.'.entries'));
});

test('personal dashboards store bible references and daily settings without storing verse text', function () {
    $user = User::factory()->create();
    $reference = ['translation' => 'sch_esword', 'book' => 'johannes', 'chapter' => 3, 'start' => 16, 'end' => 18, 'label' => 'Johannes 3,16–18'];
    $fixed = personalWidget('bible', ['bible' => ['mode' => 'fixed', 'reference' => $reference]]);
    $daily = personalWidget('bible', ['bible' => ['mode' => 'daily', 'translation' => 'bsb_esword', 'show_original' => true]]);
    $url = route('dashboard.update');
    $this->actingAs($user)->putJson($url, ['widgets' => [$fixed, $daily]])->assertOk();
    expect($user->fresh()->dashboard)->toEqual([$fixed, $daily]);
    $invalid = $daily;
    $invalid['bible']['show_original'] = 'yes';
    $this->putJson($url, ['widgets' => [$invalid]])->assertUnprocessable();
    $daily['bible']['translation'] = 'unknown';
    $this->putJson($url, ['widgets' => [$daily]])->assertUnprocessable();
    $fixed['bible']['reference']['end'] = 1;
    $this->putJson($url, ['widgets' => [$fixed]])->assertUnprocessable();
    unset($fixed['bible']['reference']);
    $this->putJson($url, ['widgets' => [$fixed]])->assertUnprocessable();
});

test('personal metrics count entries only in accessible collections', function () {
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Bücher', 'slug' => 'buecher']);
    $collection = $workspace->collections()->create(['name' => 'Gelesen']);
    $widget = personalWidget('metric', ['collection_id' => $collection->id, 'metric' => ['aggregation' => 'count']]);
    $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertUnprocessable();
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $this->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->has('dashboardTables.'.$collection->id.'.entries'));
    $widget['metric']['aggregation'] = 'unsupported';
    $this->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertUnprocessable();
});

test('personal dashboards persist the task list widget', function () {
    $user = User::factory()->create();
    $widget = personalWidget('tasks');

    $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->where('dashboard.0.type', 'tasks'));
});

test('dashboard validation uses the current user language', function (string $locale, string $message) {
    $user = User::factory()->create(['locale' => $locale]);
    $this->actingAs($user)->putJson(route('dashboard.update'), [
        'widgets' => [personalWidget('text', ['x' => 11])],
    ])->assertUnprocessable()->assertJsonPath('errors.widgets.0', $message);
})->with([
    ['de', 'Ungültige Rasterposition.'],
    ['en', 'Invalid grid position.'],
]);

test('chart series select numeric and calculated repeater fields only within the selected property', function () {
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Training', 'slug' => 'training']);
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $collection = $workspace->collections()->create(['name' => 'Training']);
    $sets = $collection->properties()->create(['name' => 'Sets', 'key' => 'sets', 'type' => 'repeater', 'configuration' => ['fields' => [
        ['key' => 'weight', 'type' => 'number', 'label' => 'Weight'],
        ['key' => 'double', 'type' => 'formula', 'label' => 'Double', 'expression' => 'weight * 2', 'instructions' => ['*', 'weight', 2]],
        ['key' => 'note', 'type' => 'text', 'label' => 'Note'],
    ]]]);
    $number = $collection->properties()->create(['name' => 'Age', 'key' => 'age', 'type' => 'number']);
    $widget = personalWidget('chart', ['collection_id' => $collection->id, 'chart' => [
        'chart_type' => 'line', 'orientation' => 'vertical', 'category' => ['property_id' => null, 'date_interval' => null],
        'series' => [
            ['property_id' => $sets->id, 'repeater_field' => 'weight', 'aggregation' => 'max', 'label' => null],
            ['property_id' => $sets->id, 'repeater_field' => 'double', 'aggregation' => 'avg', 'label' => null],
        ],
        'sort' => ['by' => 'category', 'direction' => 'asc'], 'limit' => null, 'show_legend' => true, 'show_grid' => true,
    ]]);
    $version = $this->actingAs($user)->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertOk()->json('version');
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->where('dashboard.0.chart.series.1.repeater_field', 'double'));
    $entry = $collection->articles()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Session']);
    $rows = $widget;
    $rows['chart']['category'] = ['property_id' => $sets->id, 'entry_id' => $entry->id, 'repeater_field' => 'note'];
    $this->putJson(route('dashboard.update'), ['version' => $version, 'widgets' => [$rows]])->assertOk();
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->where('dashboard.0.chart.category.entry_id', $entry->id));
    $other = $workspace->collections()->create(['name' => 'Other'])->articles()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Other']);
    foreach ([['entry_id' => $other->id], ['repeater_field' => 'missing'], ['property_id' => $number->id]] as $invalid) {
        $copy = $rows;
        $copy['chart']['category'] = $invalid + $rows['chart']['category'];
        $this->putJson(route('dashboard.update'), ['widgets' => [$copy]])->assertUnprocessable();
    }
    $rows['chart']['series'][0] = ['property_id' => $number->id, 'aggregation' => 'sum'];
    $this->putJson(route('dashboard.update'), ['widgets' => [$rows]])->assertUnprocessable();
    foreach ([[$sets->id, 'missing'], [$sets->id, 'note'], [$sets->id, null], [$number->id, 'weight']] as [$id, $key]) {
        $widget['chart']['series'][0] = ['property_id' => $id, 'repeater_field' => $key, 'aggregation' => 'max', 'label' => null];
        $this->putJson(route('dashboard.update'), ['widgets' => [$widget]])->assertUnprocessable();
    }
});

test('decoration and external widgets load no document lists, collection data or external services', function () {
    Http::preventStrayRequests();
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Dashboard', 'slug' => 'dashboard']);
    $workspace->members()->attach($user, ['role' => 'owner']);
    $collection = $workspace->collections()->create(['name' => 'Recipes']);
    Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Not selected']);
    $user->forceFill(['dashboard' => [
        personalWidget('clock'),
        personalWidget('weather'),
        personalWidget('bible', ['bible' => ['mode' => 'daily']]),
        personalWidget('countdown', ['collection_id' => $collection->id, 'countdown' => ['source' => 'google']]),
    ]])->save();

    $this->actingAs($user)->get(route('workspaces.index'))->assertInertia(fn ($page) => $page
        ->has('dashboardArticles', 0)->has('recentArticles', 0)->has('newestArticles', 0)
        ->has('dashboardCollections', 0)->has('dashboardTables', 0));

    $this->getJson(route('workspaces.index', ['dashboard_options' => 'articles']))
        ->assertJsonCount(1, 'dashboardArticles')->assertJsonMissingPath('dashboardCollections');
    $this->getJson(route('workspaces.index', ['dashboard_options' => 'collections']))
        ->assertJsonCount(1, 'dashboardCollections')->assertJsonMissingPath('dashboardArticles')
        ->assertJsonMissingPath('dashboardTables')->assertJsonMissingPath('recentArticles');
});

test('dashboard tables share only requested fields and compute formulas without exposing their inputs', function () {
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Dashboard', 'slug' => 'dashboard']);
    $workspace->members()->attach($user, ['role' => 'owner']);
    $collection = $workspace->collections()->create(['name' => 'Recipes']);
    $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Table', 'presentation_type' => 'table']);
    $amount = $collection->properties()->create(['name' => 'Amount', 'key' => 'amount', 'type' => 'number']);
    $filter = $collection->properties()->create(['name' => 'Filter', 'key' => 'filter', 'type' => 'number']);
    $ingredients = $collection->properties()->create(['name' => 'Ingredients', 'key' => 'ingredients', 'type' => 'repeater', 'configuration' => [
        'fields' => [['type' => 'catalog', 'key' => 'item', 'catalog_id' => 'ingredients']],
    ]]);
    $this->actingAs($user)->postJson(route('collections.properties.store', [$workspace, $collection]),
        ['name' => 'Double', 'type' => 'formula', 'expression' => "prop($amount->id) * 2"])->assertRedirect();
    $formula = $collection->properties()->where('type', 'formula')->sole();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Recipe']);
    $article->propertyValues()->forceCreate(['property_id' => $amount->id, 'value_number' => 7]);
    $article->propertyValues()->forceCreate(['property_id' => $filter->id, 'value_number' => 1]);
    $article->propertyValues()->forceCreate(['property_id' => $ingredients->id, 'value_text' => '[{"item":"egg"}]']);
    $widgets = [
        personalWidget('metric', ['collection_id' => $collection->id, 'metric' => ['aggregation' => 'sum', 'property_id' => $formula->id, 'filters' => [['field' => (string) $filter->id, 'value' => '1', 'operator' => '=']]]]),
        personalWidget('metric', ['collection_id' => $collection->id, 'metric' => ['aggregation' => 'count']]),
    ];
    $user->forceFill(['dashboard' => $widgets])->save();
    $path = "dashboardTables.$collection->id";
    DB::flushQueryLog();
    DB::enableQueryLog();
    try {
        $response = $this->get(route('workspaces.index'))->assertOk();
        $queries = collect(DB::getQueryLog())->map(fn ($query) => [$query['query'], $query['bindings']]);
    } finally {
        DB::disableQueryLog();
    }
    expect($queries->duplicatesStrict())->toBeEmpty();
    $response->assertInertia(fn ($page) => $page->has('dashboardTables', 1)
        ->has("$path.properties", 2)->has("$path.entries.0.property_values", 1)
        ->where("$path.entries.0.property_values.0.property_id", $filter->id)
        ->where("$path.entries.0.formula_results.$formula->id.value", 14));

    $this->getJson(route('workspaces.index', ['dashboard_preview' => $collection->id, 'dashboard_fields' => $filter->id]))
        ->assertJsonCount(1, "$path.entries.0.property_values")
        ->assertJsonPath("$path.entries.0.property_values.0.property_id", $filter->id);
});
