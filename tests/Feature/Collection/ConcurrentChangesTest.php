<?php

use App\Models\Article;
use App\Models\Property;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

beforeEach(function () {
    $this->actingAs($user = User::factory()->create());
    $this->workspace = $workspace = Workspace::create(['name' => 'Team', 'slug' => 'team']);
    $workspace->members()->attach($user, ['role' => 'editor']);
    $this->collection = $workspace->collections()->create(['name' => 'Test']);
    $this->args = [$workspace, $this->collection];
});

test('stale catalog edits and deletion cannot erase later changes to the same entry', function () {
    $url = route('catalogs.save', $this->workspace);
    $apple = ['id' => 'apple', 'names' => ['de' => 'Apfel'], 'values' => ['kcal' => 52]];
    $pear = ['id' => 'pear', 'names' => ['de' => 'Birne']];
    $this->postJson($url, ['name' => 'Food', 'entries' => [$apple, $pear], 'fields' => [['key' => 'kcal', 'type' => 'number', 'label' => 'kcal']]])->assertRedirect();
    $code = DB::table('catalogs')->sole()->code;
    $snapshot = $this->get(route('catalogs.index', [$this->workspace, 'catalog' => $code]))->viewData('page')['props'];
    $items = collect($this->getJson($snapshot['catalogs'][$code]['lookup'].'?manage=1')->assertOk()->json('managed'))->keyBy('code');
    $apple['version'] = $items['apple']['version'];
    $pear['version'] = $items['pear']['version'];
    $first = $apple;
    $first['values']['kcal'] = 55;
    $this->postJson($url, ['code' => $code, 'entries' => [$first]])->assertRedirect();
    $pear['names']['en'] = 'Pear';
    $this->postJson($url, ['code' => $code, 'entries' => [$pear]])->assertRedirect();
    $apple['names']['en'] = 'Apple';
    $this->postJson($url, ['code' => $code, 'entries' => [$apple]])->assertUnprocessable()->assertJsonValidationErrors('version');
    $this->postJson($url, ['code' => $code, 'remove' => 'apple', 'version' => $apple['version']])->assertUnprocessable()->assertJsonValidationErrors('version');
    $this->postJson($url, ['code' => $code, 'version' => $snapshot['catalogs'][$code]['importVersion'], 'file' => UploadedFile::fake()->createWithContent('food.csv', "id,name.de,kcal\napple,Apfel,50\n")])->assertUnprocessable()->assertJsonValidationErrors('version');
    $saved = DB::table('catalog_entries')->where('code', 'apple')->sole();
    expect(json_decode($saved->attributes, true)['kcal'])->toBe(55)->and($saved->deleted_at)->toBeNull();
});

test('a stale selection cannot bind the same ID in a different catalog', function (bool $nested) {
    foreach (['Food', 'Books'] as $name) {
        $this->postJson(route('catalogs.save', $this->workspace), ['name' => $name, 'entries' => [['id' => 'one', 'names' => ['en' => $name]]]])->assertRedirect();
    }
    $codes = DB::table('catalogs')->pluck('code', 'name');
    $config = fn ($id) => $nested ? ['fields' => [['type' => 'catalog', 'key' => 'food', 'catalog_id' => $id, 'label' => 'Food']]] : ['catalog_id' => $id];
    $property = $this->collection->properties()->create(['type' => $nested ? 'repeater' : 'catalog', 'name' => 'Ref', 'key' => 'ref', 'configuration' => $config($codes['Food'])]);
    $article = Article::factory()->create(['workspace_id' => $this->workspace->id, 'collection_id' => $this->collection->id, 'title' => 'A']);
    $this->patchJson(route('collections.properties.update', [...$this->args, $property]), ['name' => 'Ref', ...$config($codes['Books'])])->assertOk();
    $url = route('collections.cells.update', [...$this->args, $article, $property]);
    $body = ['revision' => 0, 'value' => $nested ? [['food' => 'one']] : 'one'];
    $key = $nested ? 'food' : 'value';
    $this->putJson($url, $body + ['catalog_ids' => [$key => $codes['Food']]])->assertConflict();
    expect($article->propertyValues()->count())->toBe(0);
    $this->putJson($url, $body + ['catalog_ids' => [$key => $codes['Books']]])->assertOk();
})->with([false, true]);

test('property changes read the latest configuration after route binding', function (bool $icon) {
    $property = $this->collection->properties()->create(['type' => 'number', 'key' => 'mass', 'name' => 'Mass', 'configuration' => ['unit' => 'g']]);
    $once = false;
    Property::retrieved(function ($row) use (&$once, $property, $icon) {
        if (! $once && $row->is($property)) {
            $once = true;
            $config = $icon ? ['unit' => 'kg'] : ['unit' => 'g', 'icon' => 'CircleCheck', 'icon_type' => 'lucide'];
            Property::whereKey($property->id)->update(['configuration' => json_encode($config)]);
        }
    });
    $params = [...$this->args, $property];
    if ($icon) {
        $this->putJson(route('collections.properties.icon.update', $params), ['icon_type' => 'lucide', 'icon' => 'CircleCheck'])->assertOk();
    } else {
        $this->patchJson(route('collections.properties.update', $params), ['name' => 'Mass', 'unit' => 'kg'])->assertOk();
    }
    expect($once)->toBeTrue()->and($property->fresh()->configuration)->toMatchArray(['unit' => 'kg', 'icon' => 'CircleCheck']);
})->with([true, false]);

test('stale dashboard widget writes are rejected and layout changes are independent', function (string $scope) {
    $this->collection->views()->create(['workspace_id' => $this->workspace->id, 'name' => 'Dashboard', 'presentation_type' => 'dashboard']);
    $url = match ($scope) {
        'collection' => route('collections.dashboard.update', $this->args),
        'workspace' => route('workspaces.dashboard.update', $this->workspace),
        'personal' => route('dashboard.update')
    };
    $widget = ['id' => (string) Str::uuid(), 'type' => 'text', 'text' => 'First', 'x' => 0, 'y' => 0, 'w' => 4, 'h' => 16];
    $version = $this->putJson($url, ['widgets' => [$widget]])->assertOk()->json('version');
    if ($scope === 'collection') {
        $this->putJson(route('collections.dashboard.layout', $this->args), ['full_width' => false])->assertOk();
    }
    $widget['text'] = 'Second';
    $current = $this->putJson($url, ['version' => $version, 'widgets' => [$widget]])->assertOk()->json('version');
    $this->putJson($url, ['version' => $version, 'widgets' => []])->assertConflict();
    $this->putJson($url, ['version' => $current, 'widgets' => []])->assertOk();
})->with(['collection', 'workspace', 'personal']);

test('moving different board cards cannot overwrite a stale shared order', function () {
    $property = $this->collection->properties()->create(['name' => 'Status', 'key' => 'status', 'type' => 'select']);
    $board = $this->collection->views()->create(['workspace_id' => $this->workspace->id, 'name' => 'Board', 'presentation_type' => 'board', 'settings' => ['property_id' => $property->id]]);
    [$a,$b,$c,$d] = Article::factory()->count(4)->create(['workspace_id' => $this->workspace->id, 'collection_id' => $this->collection->id, 'title' => 'A'])->modelKeys();
    $url = route('collections.board.move', $this->args);
    $body = ['property_id' => $property->id, 'revision' => 0, 'option_id' => null, 'expected_order' => []];
    $this->putJson($url, $body + ['article_id' => $a, 'order' => [$b, $a, $c, $d]])->assertOk();
    $this->putJson($url, $body + ['article_id' => $d, 'order' => [$a, $b, $d, $c]])->assertConflict();
    expect($board->fresh()->settings['order'])->toBe([$b, $a, $c, $d]);
    $this->assertDatabaseMissing('property_values', ['article_id' => $d, 'property_id' => $property->id]);
});

test('table reorder compares the whole previous order and rolls back other changes', function () {
    $view = $this->collection->views()->create(['workspace_id' => $this->workspace->id, 'name' => 'Table', 'presentation_type' => 'table']);
    $ids = [];
    foreach (['a', 'b', 'c'] as $i => $name) {
        $field = $this->collection->properties()->create(['type' => 'text', 'name' => $name, 'key' => $name]);
        $view->columns()->create(['property_id' => $field->id, 'position' => $i]);
        $ids[] = $field->id;
    }
    [$a,$b,$c] = $ids;
    $url = route('collections.view.update', $this->args);
    $this->putJson($url, ['columns' => [$b, $a, $c], 'expected_columns' => $ids])->assertOk();
    $this->putJson($url, ['columns' => [$c, $a, $b], 'expected_columns' => $ids, 'title_column_name' => 'Lost'])->assertConflict();
    expect($view->columns()->orderBy('position')->pluck('property_id')->all())->toBe([$b, $a, $c])
        ->and($view->columns()->orderBy('position')->pluck('position')->all())->toBe([0, 1, 2])
        ->and($view->fresh()->settings['title_column_name'] ?? null)->toBeNull();
});

test('multi select labels are unique in the database and can swap without losing IDs', function () {
    $property = $this->collection->properties()->create(['type' => 'multi_select', 'key' => 'tags', 'name' => 'Tags']);
    $params = [...$this->args, $property];
    $url = route('collections.properties.options.store', $params);
    $a = $this->postJson($url, ['label' => 'A'])->assertCreated()->json('id');
    $b = $this->postJson($url, ['label' => 'B'])->assertCreated()->json('id');
    $this->postJson($url, ['label' => 'A'])->assertUnprocessable();
    $this->patchJson(route('collections.properties.update', $params), ['name' => 'Tags', 'options' => [['id' => $a, 'label' => 'B'], ['id' => $b, 'label' => 'A']]])->assertOk();
    expect($property->options()->find($a)->label)->toBe('B');
    expect(fn () => DB::transaction(fn () => $property->options()->create(['label' => 'A', 'value' => 'other', 'position' => 2])))->toThrow(UniqueConstraintViolationException::class);
});
