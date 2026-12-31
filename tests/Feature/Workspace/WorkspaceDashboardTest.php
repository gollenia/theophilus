<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Str;

test('pie charts save ranges and custom slices and validate their conditions', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Berge']);
    $height = $collection->properties()->create(['name' => 'Höhe', 'key' => 'height', 'type' => 'number']);
    $other = $workspace->collections()->create(['name' => 'Andere']);
    $foreign = $other->properties()->create(['name' => 'Fremd', 'key' => 'foreign', 'type' => 'number']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'chart', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 8, 'collection_id' => $collection->id, 'chart' => [
        'chart_type' => 'pie', 'orientation' => 'vertical', 'category' => ['property_id' => null, 'date_interval' => null],
        'series' => [['property_id' => null, 'aggregation' => 'count', 'label' => 'Anzahl']],
        'sort' => ['by' => 'category', 'direction' => 'asc'], 'limit' => null, 'show_legend' => true, 'show_grid' => true,
        'pie' => ['mode' => 'ranges', 'range_property_id' => $height->id, 'ranges' => [
            ['id' => (string) Str::uuid(), 'label' => '2000er', 'min' => 2000, 'max' => 3000], ['id' => (string) Str::uuid(), 'label' => '3000er', 'min' => 3000, 'max' => null],
        ], 'slices' => []],
    ]];
    $url = route('workspaces.dashboard.update', $workspace);
    $version = $this->actingAs($editor)->putJson($url, ['widgets' => [$widget]])->assertOk()->json('version');
    expect($workspace->fresh()->dashboard)->toBe([$widget]);
    $widget['chart']['pie']['range_property_id'] = $foreign->id;
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
    $widget['chart']['pie']['range_property_id'] = $height->id;
    $widget['chart']['pie']['ranges'][0]['max'] = 1000;
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
    $widget['chart']['pie'] = ['mode' => 'custom', 'range_property_id' => null, 'ranges' => [], 'slices' => [
        ['id' => (string) Str::uuid(), 'label' => 'Hohe Berge', 'filters' => [['field' => (string) $height->id, 'operator' => '>=', 'value' => '3000']]],
    ]];
    $this->putJson($url, ['version' => $version, 'widgets' => [$widget]])->assertOk();
    $widget['chart']['pie']['slices'][0]['filters'][0]['field'] = (string) $foreign->id;
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
});

test('workspace dashboards persist widget title visibility and reject invalid values', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'text', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 3, 'show_title' => false];
    $url = route('workspaces.dashboard.update', $workspace);

    $version = $this->actingAs($editor)->putJson($url, ['widgets' => [$widget]])->assertOk()->json('version');
    $this->get(route('workspaces.show', $workspace))->assertInertia(fn ($page) => $page->where('dashboard.0.show_title', false));
    $widget['show_title'] = true;
    $this->putJson($url, ['version' => $version, 'widgets' => [$widget]])->assertOk();
    $widget['show_title'] = 'invalid';
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable()->assertJsonValidationErrors('widgets.0.show_title');
    expect($workspace->fresh()->dashboard[0]['show_title'])->toBeTrue();
});

test('workspace dashboards persist widget border settings and reject invalid values', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'text', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 3, 'show_border' => false];
    $url = route('workspaces.dashboard.update', $workspace);

    $version = $this->actingAs($editor)->putJson($url, ['widgets' => [$widget]])->assertOk()->json('version');
    $this->get(route('workspaces.show', $workspace))->assertInertia(fn ($page) => $page->where('dashboard.0.show_border', false));
    $widget['show_border'] = true;
    $this->putJson($url, ['version' => $version, 'widgets' => [$widget]])->assertOk();
    $widget['show_border'] = 'invalid';
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable()->assertJsonValidationErrors('widgets.0.show_border');
    expect($workspace->fresh()->dashboard[0]['show_border'])->toBeTrue();
});

test('editors can save a dashboard and viewers can read it but not change it', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Dokument', 'icon' => '📖', 'icon_type' => 'emoji', 'cover_image_path' => 'covers/test.jpg']);
    $article->forceFill(['cover_focus_x' => 20, 'cover_focus_y' => 80])->save();
    $widgets = [['id' => (string) Str::uuid(), 'type' => 'article', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 3, 'article_id' => $article->id]];
    $url = route('workspaces.dashboard.update', $workspace);
    $this->actingAs($viewer)->putJson($url, ['widgets' => $widgets])->assertForbidden();
    $this->actingAs($editor)->putJson($url, ['widgets' => $widgets])->assertOk();
    expect($workspace->fresh()->dashboard)->toBe($widgets);
    $this->actingAs($viewer)->get(route('workspaces.show', $workspace))->assertOk()->assertInertia(fn ($page) => $page->has('dashboard', 1)->where('dashboard.0.article_id', $article->id)->where('dashboardArticles.0.icon', '📖')->where('dashboardArticles.0.cover_image_path', 'covers/test.jpg')->where('dashboardArticles.0.cover_focus_x', 20)->where('dashboardArticles.0.cover_focus_y', 80));
});

test('rejects foreign documents and invalid positions', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $other = Workspace::factory()->create(['name' => 'Other', 'slug' => 'other']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::factory()->create(['workspace_id' => $other->id, 'title' => 'Fremd']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'article', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 3, 'article_id' => $article->id];
    $this->actingAs($editor)->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertUnprocessable();
    $widget = ['id' => $widget['id'], 'type' => 'text', 'x' => 10, 'y' => 0, 'w' => 4, 'h' => 3, 'text' => 'Text'];
    $this->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertUnprocessable();
    expect($workspace->fresh()->dashboard)->toBeNull();
});

test('recent pages are personal and newest pages are ordered by creation date', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $workspace->forceFill(['dashboard' => [['type' => 'recent'], ['type' => 'newest']]])->save();
    $firstUser = User::factory()->create();
    $secondUser = User::factory()->create();
    $workspace->members()->attach($firstUser, ['role' => 'viewer']);
    $workspace->members()->attach($secondUser, ['role' => 'viewer']);
    $old = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Alt', 'created_at' => now()->subDay()]);
    $new = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Neu', 'icon' => '📖', 'icon_type' => 'emoji', 'created_at' => now()]);
    $this->actingAs($firstUser)->get(route('articles.show', [$workspace, $old]))->assertOk();
    $this->actingAs($secondUser)->get(route('articles.show', [$workspace, $new]))->assertOk();
    $this->actingAs($firstUser)->get(route('workspaces.show', $workspace))->assertOk()->assertInertia(fn ($page) => $page
        ->has('recentArticles', 1)->where('recentArticles.0.id', $old->id)->has('recentArticles.0.visited_at')
        ->where('newestArticles.0.id', $new->id)->where('newestArticles.0.icon', '📖')->where('newestArticles.0.icon_type', 'emoji')->where('newestArticles.1.id', $old->id));
    $this->actingAs($secondUser)->get(route('workspaces.show', $workspace))->assertOk()->assertInertia(fn ($page) => $page
        ->has('recentArticles', 1)->where('recentArticles.0.id', $new->id));
});

test('the new page widgets can be saved', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $widgets = collect(['recent', 'newest'])->map(fn ($type, $index) => ['id' => (string) Str::uuid(), 'type' => $type, 'title' => 'Meine Seiten', 'x' => $index * 4, 'y' => 0, 'w' => 4, 'h' => 5])->all();
    $this->actingAs($editor)->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => $widgets])->assertOk();
    expect($workspace->fresh()->dashboard)->toBe($widgets);
});

test('text widget header icons are saved and invalid icon types are rejected', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'text', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 3, 'icon' => 'Star', 'icon_type' => 'lucide', 'color' => 'blue'];
    $url = route('workspaces.dashboard.update', $workspace);
    $this->actingAs($editor)->putJson($url, ['widgets' => [$widget]])->assertOk();
    expect($workspace->fresh()->dashboard[0]['icon'])->toBe('Star')->and($workspace->fresh()->dashboard[0]['color'])->toBe('blue');
    $widget['icon_type'] = 'upload';
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
    $widget['icon_type'] = 'lucide';
    $widget['color'] = 'invalid';
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
});

test('stores the finer dashboard grid coordinates', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'text', 'x' => 0, 'y' => 60, 'w' => 4, 'h' => 26, 'grid_version' => 2];
    $this->actingAs($editor)->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertOk();
    expect($workspace->fresh()->dashboard)->toBe([$widget]);
});

test('collection widgets only accept properties from their collection', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Collection']);
    $other = $workspace->collections()->create(['name' => 'Andere']);
    $property = $collection->properties()->create(['name' => 'Status', 'key' => 'status', 'type' => 'text']);
    $entry = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $entry->propertyValues()->forceCreate(['property_id' => $property->id, 'value_text' => 'Offen']);
    $foreign = $other->properties()->create(['name' => 'Andere', 'key' => 'other', 'type' => 'text']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'collection_table', 'collection_id' => $collection->id, 'property_ids' => [$property->id], 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 5];
    $this->actingAs($editor)->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.show', $workspace))->assertOk()->assertInertia(fn ($page) => $page->has('dashboardTables.'.$collection->id.'.properties', 1)->where('dashboardTables.'.$collection->id.'.entries.0.title', 'Eintrag')->where('dashboardTables.'.$collection->id.'.entries.0.property_values.0.value_text', 'Offen'));
    $widget['property_ids'] = [$foreign->id];
    $this->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertUnprocessable();
});

test('chart filters only accept complete values and properties from their collection', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Touren']);
    $number = $collection->properties()->create(['name' => 'Höhe', 'key' => 'height', 'type' => 'number']);
    $other = $workspace->collections()->create(['name' => 'Andere']);
    $foreign = $other->properties()->create(['name' => 'Fremd', 'key' => 'foreign', 'type' => 'number']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'chart', 'collection_id' => $collection->id, 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 5, 'chart' => [
        'chart_type' => 'bar', 'orientation' => 'vertical', 'category' => ['property_id' => null, 'date_interval' => null],
        'series' => [['property_id' => null, 'aggregation' => 'count', 'label' => 'Anzahl']],
        'sort' => ['by' => 'category', 'direction' => 'asc'], 'limit' => null, 'show_legend' => true, 'show_grid' => true,
        'filters' => [['field' => (string) $number->id, 'operator' => '>=', 'value' => '100']],
    ]];
    $url = route('workspaces.dashboard.update', $workspace);
    $version = $this->actingAs($editor)->putJson($url, ['widgets' => [$widget]])->assertOk()->json('version');
    expect($workspace->fresh()->dashboard)->toBe([$widget]);
    $this->get(route('workspaces.show', $workspace).'?dashboard_preview='.$other->id)->assertOk()->assertInertia(fn ($page) => $page->has('dashboardTables.'.$other->id.'.properties', 1));
    $widget['chart']['filters'][0]['field'] = (string) $foreign->id;
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
    $widget['chart']['filters'][0]['field'] = (string) $number->id;
    $widget['chart']['filters'][0]['value'] = '';
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
    $widget['chart']['filters'][0]['value'] = '100';
    $widget['chart']['filters'][0]['operator'] = 'contains';
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
    $widget['chart']['filters'][0]['operator'] = 'not_contains';
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
    $text = $collection->properties()->create(['name' => 'Name', 'key' => 'name', 'type' => 'text']);
    $widget['chart']['filters'][0]['field'] = (string) $text->id;
    $this->putJson($url, ['version' => $version, 'widgets' => [$widget]])->assertOk();
});

test('preserves the selected collection property order when saving the dashboard', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Collection']);
    $first = $collection->properties()->create(['name' => 'Erste', 'key' => 'first', 'type' => 'text']);
    $second = $collection->properties()->create(['name' => 'Zweite', 'key' => 'second', 'type' => 'text']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'collection_table', 'collection_id' => $collection->id, 'property_ids' => [$second->id, $first->id], 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 5];

    $this->actingAs($editor)->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.show', $workspace))->assertOk()->assertInertia(fn ($page) => $page->where('dashboard.0.property_ids', [$second->id, $first->id]));
});

test('chart widgets save their settings and load collection data', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Touren']);
    $date = $collection->properties()->create(['name' => 'Datum', 'key' => 'date', 'type' => 'date']);
    $number = $collection->properties()->create(['name' => 'Höhenmeter', 'key' => 'height', 'type' => 'number']);
    $entry = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Tour']);
    $entry->propertyValues()->forceCreate(['property_id' => $number->id, 'value_number' => 1200]);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'chart', 'collection_id' => $collection->id, 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 5, 'chart' => [
        'chart_type' => 'bar', 'orientation' => 'horizontal',
        'category' => ['property_id' => $date->id, 'date_interval' => 'year'],
        'series' => [['property_id' => $number->id, 'aggregation' => 'sum', 'label' => 'Höhenmeter']],
        'sort' => ['by' => 'category', 'direction' => 'asc'], 'limit' => null, 'show_legend' => true, 'show_grid' => true,
    ]];
    $this->actingAs($editor)->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertOk();
    expect($workspace->fresh()->dashboard)->toBe([$widget]);
    $this->get(route('workspaces.show', $workspace))->assertOk()->assertInertia(fn ($page) => $page
        ->where('dashboard.0.chart.category.date_interval', 'year')
        ->where('dashboardTables.'.$collection->id.'.entries.0.property_values.0.value_number', fn ($value) => is_numeric($value) && (float) $value === 1200.0));

    $other = $workspace->collections()->create(['name' => 'Andere']);
    $foreign = $other->properties()->create(['name' => 'Fremd', 'key' => 'foreign', 'type' => 'number']);
    $widget['chart']['series'][0]['property_id'] = $foreign->id;
    $this->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertUnprocessable();
    $widget['chart']['series'][0]['property_id'] = $number->id;
    $widget['chart']['category']['property_id'] = $number->id;
    $this->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertUnprocessable();
});

test('gauge charts store a positive maximum and reject invalid ranges', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Touren']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'chart', 'collection_id' => $collection->id, 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 5, 'chart' => [
        'chart_type' => 'gauge', 'gauge_max' => 1000, 'orientation' => 'vertical',
        'category' => ['property_id' => null, 'date_interval' => null],
        'series' => [['property_id' => null, 'aggregation' => 'count', 'label' => 'Anzahl']],
        'sort' => ['by' => 'category', 'direction' => 'asc'], 'limit' => null, 'show_legend' => true, 'show_grid' => true,
    ]];
    $url = route('workspaces.dashboard.update', $workspace);
    $this->actingAs($editor)->putJson($url, ['widgets' => [$widget]])->assertOk();
    expect($workspace->fresh()->dashboard)->toBe([$widget]);
    $widget['chart']['gauge_max'] = 0;
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
});

test('all text widget palette colors can be saved and loaded', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $colors = ['default', 'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose'];
    $widgets = collect($colors)->map(fn ($color, $index) => ['id' => (string) Str::uuid(), 'type' => 'text', 'x' => 0, 'y' => $index * 3, 'w' => 4, 'h' => 3, 'color' => $color])->all();

    $this->actingAs($editor)->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => $widgets])->assertOk();
    expect($workspace->fresh()->dashboard)->toBe($widgets);
    $this->get(route('workspaces.show', $workspace))->assertInertia(fn ($page) => $page->where('dashboard', $widgets));
});

test('chart count series save separate conditions and reject invalid conditions', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Messwerte']);
    $number = $collection->properties()->create(['name' => 'Wert', 'key' => 'wert', 'type' => 'number']);
    $status = $collection->properties()->create(['name' => 'Status', 'key' => 'status', 'type' => 'status']);
    $option = $status->options()->create(['label' => 'Erledigt', 'value' => 'done', 'status_group' => 'done']);
    $other = $workspace->collections()->create(['name' => 'Andere']);
    $foreign = $other->properties()->create(['name' => 'Fremd', 'key' => 'fremd', 'type' => 'number']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'chart', 'collection_id' => $collection->id, 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 5, 'chart' => [
        'chart_type' => 'bar', 'orientation' => 'vertical', 'category' => ['property_id' => null, 'date_interval' => null],
        'series' => [
            ['property_id' => null, 'aggregation' => 'count', 'label' => 'Über 100', 'filters' => [['field' => (string) $number->id, 'operator' => '>', 'value' => '100']]],
            ['property_id' => null, 'aggregation' => 'count', 'label' => 'Erledigt', 'filters' => [['field' => (string) $status->id, 'operator' => '=', 'value' => (string) $option->id]]],
        ],
        'sort' => ['by' => 'category', 'direction' => 'asc'], 'limit' => null, 'show_legend' => true, 'show_grid' => true,
    ]];
    $url = route('workspaces.dashboard.update', $workspace);
    $this->actingAs($editor)->putJson($url, ['widgets' => [$widget]])->assertOk();
    expect($workspace->fresh()->dashboard)->toBe([$widget]);
    $this->get(route('workspaces.show', $workspace))->assertInertia(fn ($page) => $page->where('dashboard.0.chart.series.0.filters.0.value', '100'));
    $invalid = $widget;
    $invalid['chart']['series'][0]['filters'][0]['field'] = (string) $foreign->id;
    $this->putJson($url, ['widgets' => [$invalid]])->assertUnprocessable();
    $invalid = $widget;
    $invalid['chart']['series'][0]['filters'][0]['value'] = 'nicht numerisch';
    $this->putJson($url, ['widgets' => [$invalid]])->assertUnprocessable();
    $invalid = $widget;
    $invalid['chart']['series'][1]['filters'][0]['value'] = '999999';
    $this->putJson($url, ['widgets' => [$invalid]])->assertUnprocessable();
    $invalid = $widget;
    $invalid['chart']['series'][0]['aggregation'] = 'sum';
    $invalid['chart']['series'][0]['property_id'] = $number->id;
    $this->putJson($url, ['widgets' => [$invalid]])->assertUnprocessable();
    expect($workspace->fresh()->dashboard)->toBe([$widget]);
});

test('dashboard headings, dividers and spacers are saved and visible to workspace members', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $widgets = [
        ['id' => (string) Str::uuid(), 'type' => 'heading', 'title' => 'Meine Überschrift', 'x' => 0, 'y' => 0, 'w' => 12, 'h' => 6, 'grid_version' => 2],
        ['id' => (string) Str::uuid(), 'type' => 'divider', 'x' => 0, 'y' => 6, 'w' => 12, 'h' => 4, 'grid_version' => 2],
        ['id' => (string) Str::uuid(), 'type' => 'spacer', 'x' => 0, 'y' => 10, 'w' => 12, 'h' => 6, 'grid_version' => 2],
    ];
    $url = route('workspaces.dashboard.update', $workspace);
    $this->actingAs($viewer)->putJson($url, ['widgets' => $widgets])->assertForbidden();
    $this->actingAs($editor)->putJson($url, ['widgets' => $widgets])->assertOk();
    expect($workspace->fresh()->dashboard)->toBe($widgets);
    $this->actingAs($viewer)->get(route('workspaces.show', $workspace))->assertOk()
        ->assertInertia(fn ($page) => $page->where('dashboard', $widgets));
});

test('workspace dashboards save the hexadecimal converter widget', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'hex-converter']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'hex_converter', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 16];

    $this->actingAs($editor)->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.show', $workspace))->assertOk()->assertInertia(fn ($page) => $page->where('dashboard.0.type', 'hex_converter'));
    expect($workspace->fresh()->dashboard)->toBe([$widget]);
});

test('workspace dashboards save mini calendar widgets', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'mini-calendar']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'mini_calendar', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 16];

    $this->actingAs($editor)->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.show', $workspace))->assertOk()->assertInertia(fn ($page) => $page->where('dashboard.0.type', 'mini_calendar'));
    expect($workspace->fresh()->dashboard)->toBe([$widget]);
});

test('workspace dashboards save clock widgets', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'clock']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'clock', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 16];
    $this->actingAs($editor)->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertOk();
    expect($workspace->fresh()->dashboard)->toBe([$widget]);
    $this->get(route('workspaces.show', $workspace))->assertInertia(fn ($page) => $page->where('dashboard.0.type', 'clock'));
});

test('workspace greeting headings retain their setting without storing a user name', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'greeting']);
    $editor = User::factory()->create(['name' => 'Anna Beispiel']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'greeting_heading', 'x' => 0, 'y' => 0, 'w' => 12, 'h' => 6, 'greeting' => ['show_name' => true]];
    $url = route('workspaces.dashboard.update', $workspace);
    $this->actingAs($editor)->putJson($url, ['widgets' => [$widget]])->assertOk();
    expect($workspace->fresh()->dashboard)->toBe([$widget]);
    $widget['greeting']['name'] = 'Anna';
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable()->assertJsonValidationErrors('widgets.0.greeting');
});

test('workspace dashboards save weather widgets with or without a selected city', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'weather']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'weather', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 16, 'weather' => ['mode' => 'today']];
    $url = route('workspaces.dashboard.update', $workspace);
    $version = $this->actingAs($editor)->putJson($url, ['widgets' => [$widget]])->assertOk()->json('version');
    $widget['weather']['location'] = ['name' => 'Linz', 'latitude' => 48.3, 'longitude' => 14.3];
    $this->putJson($url, ['version' => $version, 'widgets' => [$widget]])->assertOk();
    expect($workspace->fresh()->dashboard)->toEqual([$widget]);
    unset($widget['weather']['location']['longitude']);
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable()->assertJsonValidationErrors('widgets.0.weather.location.longitude');
    $widget['weather']['location'] = [];
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable()->assertJsonValidationErrors('widgets.0.weather.location');
});

test('workspace countdowns persist collection references and reject foreign entries and properties', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'countdown']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Termine']);
    $other = $workspace->collections()->create(['name' => 'Andere']);
    $date = $collection->properties()->create(['name' => 'Datum', 'key' => 'date', 'type' => 'date']);
    $text = $collection->properties()->create(['name' => 'Text', 'key' => 'text', 'type' => 'text']);
    $entry = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Termin']);
    $foreign = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $other->id, 'title' => 'Andere']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'countdown', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 16, 'collection_id' => $collection->id,
        'countdown' => ['source' => 'collection', 'property_id' => $date->id, 'entry_id' => $entry->id]];
    $url = route('workspaces.dashboard.update', $workspace);

    $this->actingAs($editor)->putJson($url, ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.show', $workspace))->assertOk()->assertInertia(fn ($page) => $page->where('dashboard.0.countdown.entry_id', $entry->id)->has('dashboardTables.'.$collection->id.'.entries'));
    $widget['countdown']['entry_id'] = $foreign->id;
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
    $widget['countdown']['entry_id'] = $entry->id;
    $widget['countdown']['property_id'] = $text->id;
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
});

test('workspace bookmark widgets persist links and validate addresses and icons', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'bookmarks']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'bookmarks', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 16, 'bookmarks' => [
        ['id' => (string) Str::uuid(), 'url' => 'https://example.com/guide', 'title' => 'Anleitung', 'icon_type' => 'favicon', 'icon' => null],
        ['id' => (string) Str::uuid(), 'url' => 'https://example.org/', 'title' => null, 'icon_type' => 'lucide', 'icon' => 'BookOpen'],
    ]];
    $url = route('workspaces.dashboard.update', $workspace);

    $this->actingAs($editor)->putJson($url, ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.show', $workspace))->assertOk()->assertInertia(fn ($page) => $page->where('dashboard.0.bookmarks', $widget['bookmarks']));
    $widget['bookmarks'][0]['url'] = 'javascript:alert(1)';
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable()->assertJsonValidationErrors('widgets.0.bookmarks.0.url');
    $widget['bookmarks'][0]['url'] = 'https://example.com/guide';
    $widget['bookmarks'][1]['icon'] = null;
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable()->assertJsonValidationErrors('widgets.0.bookmarks.1.icon');
});

test('dashboard maps load coordinates and require a location from the selected collection', function () {
    $workspace = Workspace::factory()->create(['name' => 'Orte', 'slug' => 'orte']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Reisen']);
    $location = $collection->properties()->create(['name' => 'Ort', 'key' => 'ort', 'type' => 'location']);
    $text = $collection->properties()->create(['name' => 'Land', 'key' => 'land', 'type' => 'text']);
    $foreign = $workspace->collections()->create(['name' => 'Andere'])->properties()->create(['name' => 'Ort', 'key' => 'ort', 'type' => 'location']);
    $entry = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Wien', 'collection_id' => $collection->id]);
    $entry->propertyValues()->forceCreate(['property_id' => $location->id, 'latitude' => 48.2, 'longitude' => 16.37]);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'map', 'x' => 0, 'y' => 0, 'w' => 6, 'h' => 30, 'collection_id' => $collection->id,
        'map' => ['property_id' => $location->id, 'style' => 'hiking', 'filters' => [['field' => (string) $text->id, 'operator' => '=', 'value' => 'Österreich']]]];
    $url = route('workspaces.dashboard.update', $workspace);
    $this->actingAs($user)->putJson($url, ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.show', $workspace))->assertInertia(fn ($page) => $page
        ->where('dashboard.0.map.style', 'hiking')
        ->where('dashboardTables.'.$collection->id.'.entries.0.property_values.0.latitude', fn ($value) => (float) $value === 48.2));
    foreach ([$foreign->id, $text->id, null] as $id) {
        $widget['map']['property_id'] = $id;
        $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
    }
});

test('workspace bible widgets keep the fixed verse when daily mode is enabled', function () {
    $workspace = Workspace::factory()->create(['name' => 'Bibel', 'slug' => 'bibel']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $reference = ['translation' => 'sch_esword', 'book' => 'johannes', 'chapter' => 3, 'start' => 16, 'end' => 16, 'label' => 'Johannes 3,16'];
    $widget = ['id' => (string) Str::uuid(), 'type' => 'bible', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 20,
        'bible' => ['mode' => 'daily', 'translation' => 'wlc_esword', 'reference' => $reference, 'show_original' => true]];
    $this->actingAs($editor)->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertOk();
    expect($workspace->fresh()->dashboard)->toEqual([$widget]);
});

test('dashboard metrics validate the aggregation and filters against their own collection', function () {
    $workspace = Workspace::factory()->create(['name' => 'Touren', 'slug' => 'touren']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Berge']);
    $height = $collection->properties()->create(['name' => 'Höhe', 'key' => 'height', 'type' => 'number']);
    $name = $collection->properties()->create(['name' => 'Ort', 'key' => 'place', 'type' => 'text']);
    $foreign = $workspace->collections()->create(['name' => 'Andere'])->properties()->create(['name' => 'Höhe', 'key' => 'height', 'type' => 'number']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'metric', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 16, 'collection_id' => $collection->id,
        'metric' => ['aggregation' => 'avg', 'property_id' => $height->id, 'unit' => 'm', 'filters' => [['field' => (string) $height->id, 'operator' => '>=', 'value' => '2000']]]];
    $url = route('workspaces.dashboard.update', $workspace);
    $this->actingAs($user)->putJson($url, ['widgets' => [$widget]])->assertOk();
    $this->get(route('workspaces.show', $workspace))->assertInertia(fn ($page) => $page
        ->where('dashboard.0.metric.aggregation', 'avg')->has('dashboardTables.'.$collection->id.'.properties', 1));
    foreach ([$foreign->id, $name->id, null] as $id) {
        $invalid = $widget;
        $invalid['metric']['property_id'] = $id;
        $this->putJson($url, ['widgets' => [$invalid]])->assertUnprocessable();
    }
    $widget['metric']['filters'][0]['field'] = (string) $foreign->id;
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
    $widget['metric'] = ['aggregation' => 'count', 'property_id' => $height->id];
    $this->putJson($url, ['widgets' => [$widget]])->assertUnprocessable();
});

test('workspace dashboards accept the personal task list widget', function () {
    $workspace = Workspace::factory()->create(['name' => 'Team', 'slug' => 'team']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $widget = ['id' => (string) Str::uuid(), 'type' => 'tasks', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 16, 'grid_version' => 2];

    $this->actingAs($editor)->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => [$widget]])->assertOk();
    expect($workspace->fresh()->dashboard)->toBe([$widget]);
});

test('only workspace dashboards can save a full width task board alongside the task list', function () {
    $workspace = Workspace::factory()->create(['name' => 'Team', 'slug' => 'team']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $widgets = [
        ['id' => (string) Str::uuid(), 'type' => 'tasks', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 16, 'grid_version' => 2],
        ['id' => (string) Str::uuid(), 'type' => 'task_kanban', 'x' => 0, 'y' => 16, 'w' => 12, 'h' => 32, 'grid_version' => 2],
    ];
    $this->actingAs($editor)->putJson(route('workspaces.dashboard.update', $workspace), ['widgets' => $widgets])->assertOk();
    expect($workspace->fresh()->dashboard)->toBe($widgets);
    $this->putJson(route('dashboard.update'), ['widgets' => $widgets])->assertJsonValidationErrors('widgets.1.type');
});
