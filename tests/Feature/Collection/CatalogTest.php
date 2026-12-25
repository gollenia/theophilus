<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use App\Services\Catalogs\CatalogRegistry;
use App\Services\CollectionChartData;
use App\Services\FormulaService;
use Illuminate\Http\UploadedFile;

function catalogSnapshot($test, string $code): array
{
    $props = $test->get(route('catalogs.index', [$test->workspace, 'catalog' => $code]))->assertOk()->viewData('page')['props'];

    return [$props['catalogs'][$code], collect($props['items'])->keyBy('code')];
}

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->workspace = $w = Workspace::create(['name' => 'Team', 'slug' => 'team']);
    $w->members()->attach($this->user, ['role' => 'editor']);
    $this->actingAs($this->user);
    $this->url = route('catalogs.save', [$w]);
    $this->collection = $c = $w->collections()->create(['name' => 'Recipes']);
    $c->views()->create(['workspace_id' => $w->id, 'name' => 'All', 'presentation_type' => 'table', 'query_definition' => ['sorts' => []]]);
    $this->article = Article::forceCreate(['workspace_id' => $w->id, 'collection_id' => $c->id, 'title' => 'A']);
    $this->store = route('collections.properties.store', [$w, $c]);
    $this->field = ['key' => 'kcal', 'type' => 'number', 'label' => 'Energy'];
    $this->entry = ['id' => 'apple', 'names' => ['de' => 'Testapfel'], 'values' => ['kcal' => 52]];
});

it('keeps package overrides scoped and restores names', function () {
    $registry = app(CatalogRegistry::class);
    $original = $registry->items($this->workspace->id, 'ingredients')['apple'];
    expect($original['image'])->toEndWith('apple.webp');
    $this->postJson($this->url, ['code' => 'ingredients', 'version' => catalogSnapshot($this, 'ingredients')[0]['version'], 'fields' => [$this->field], 'entries' => [$this->entry]])->assertRedirect();
    $other = Workspace::create(['name' => 'Other', 'slug' => 'other']);
    expect($registry->items($other->id, 'ingredients')['apple'])->toBe($original);
    expect($registry->items($this->workspace->id, 'ingredients')['apple']['local']['de'])->toBe('Testapfel');
    $this->postJson($this->url, ['code' => 'ingredients', 'entries' => [['id' => 'apple', 'version' => catalogSnapshot($this, 'ingredients')[1]['apple']['version'], 'names' => []]]])->assertRedirect();
    expect($registry->items($this->workspace->id, 'ingredients')['apple']['name'])->toBe($original['name']);
    $this->postJson(route('catalogs.save', [$other]), ['name' => 'Bad'])->assertForbidden();
    $this->workspace->members()->updateExistingPivot($this->user, ['role' => 'viewer']);
    $this->postJson($this->url, ['name' => 'Bad'])->assertForbidden();
});

it('resolves current and retired references in formulas and repeated rows', function () {
    $w = $this->workspace;
    $c = $this->collection;
    $this->postJson($this->url, ['name' => 'Food', 'fields' => [$this->field], 'entries' => [$this->entry]])->assertRedirect();
    $code = DB::table('catalogs')->sole()->code;
    $this->postJson($this->store, ['name' => 'Food', 'type' => 'catalog', 'catalog_id' => $code])->assertRedirect();
    $p = $c->properties()->sole();
    $url = route('collections.cells.update', [$w, $c, $this->article, $p]);
    $this->putJson($url, ['catalog_ids' => ['value' => $code], 'revision' => 0, 'value' => 'bad'])->assertUnprocessable();
    $this->putJson($url, ['catalog_ids' => ['value' => $code], 'revision' => 0, 'value' => 'apple'])->assertOk();
    $fields = [['type' => 'catalog', 'key' => 'food', 'label' => 'Food', 'catalog_id' => $code], ['key' => 'g', 'type' => 'number', 'label' => 'Grams'], ['key' => 'energy', 'type' => 'formula', 'label' => 'Total', 'expression' => '_cat_4_food_kcal * g / 100']];
    $this->postJson($this->store, ['type' => 'repeater', 'name' => 'Rows', 'fields' => $fields])->assertRedirect();
    $rows = $c->properties()->whereType('repeater')->sole();
    $rowUrl = route('collections.cells.update', [$w, $c, $this->article, $rows]);
    $this->putJson($rowUrl, ['catalog_ids' => ['food' => $code], 'revision' => 0, 'value' => [['food' => 'apple', 'g' => 150]]])->assertOk();
    $check = function ($value) use ($p, $c, $rows) {
        $engine = app(FormulaService::class);
        expect($engine->evaluate('catalog('.$p->id.', "kcal")', $c, $this->article->fresh()))->toEqual($value);
        expect($engine->evaluate('row_sum('.$rows->id.', "energy")', $c, $this->article->fresh()))->toEqual($value * 1.5);
    };
    $check(52);
    $this->postJson($this->store, ['type' => 'formula', 'name' => 'Kcal', 'expression' => 'catalog('.$p->id.', "kcal")'])->assertRedirect();
    $chart = app(CollectionChartData::class)->forCollection($c->fresh());
    $chartRows = json_decode($chart['entries']->first()->propertyValues->firstWhere('property_id', $rows->id)->value_text, true);
    expect($chartRows[0]['_cat_4_food_kcal'])->toBe(52);
    expect($this->article->fresh()->propertyValues->firstWhere('property_id', $rows->id)->value_text)->not->toContain('_cat_');
    $this->patchJson(route('collections.properties.update', [$w, $c, $p]), ['name' => 'Food', 'catalog_id' => 'ingredients'])->assertUnprocessable();
    $this->postJson($this->url, ['code' => $code, 'entries' => [array_replace($this->entry, ['version' => catalogSnapshot($this, $code)[1]['apple']['version'], 'values' => ['kcal' => 50]])]])->assertRedirect();
    $check(50);
    $this->postJson($this->url, ['code' => $code, 'version' => catalogSnapshot($this, $code)[1]['apple']['version'], 'remove' => 'apple'])->assertRedirect();
    $check(50);
    $this->putJson($rowUrl, ['catalog_ids' => ['food' => $code], 'revision' => 1, 'value' => [['food' => 'apple', 'g' => 110]]])->assertOk();
    $this->putJson($url, ['catalog_ids' => ['value' => $code], 'revision' => 1, 'value' => null])->assertOk();
    $this->putJson($url, ['catalog_ids' => ['value' => $code], 'revision' => 2, 'value' => 'apple'])->assertUnprocessable();
});

it('serves the workspace catalog and a shared compact index on collection pages', function () {
    $this->get(route('catalogs.index', [$this->workspace]))->assertOk()->assertInertia(fn ($page) => $page->component('catalogs/index')->has('items')->where('active', 'ingredients'));
    $this->postJson($this->store, ['type' => 'catalog', 'name' => 'Ingredient', 'catalog_id' => 'ingredients'])->assertRedirect();
    $this->get(route('collections.show', [$this->workspace, $this->collection]))->assertOk()->assertInertia(fn ($page) => $page->has('catalogs.ingredients.items.apple.name')->missing('catalogs.ingredients.items.apple.local'));
});

it('round trips both export formats by stable id and rejects a bad row atomically', function () {
    $this->postJson($this->url, ['name' => 'Food', 'fields' => [$this->field], 'entries' => [$this->entry]])->assertRedirect();
    $code = DB::table('catalogs')->sole()->code;
    foreach (['csv', 'json'] as $format) {
        $export = $this->get(route('catalogs.export', [$this->workspace, $code, $format]))->assertOk()->streamedContent();
        $file = UploadedFile::fake()->createWithContent('food.'.$format, $export);
        $this->postJson($this->url, compact('code', 'file') + ['version' => catalogSnapshot($this, $code)[0]['importVersion']])->assertRedirect();
        expect(DB::table('catalog_entries')->count())->toBe(1);
    }
    $file = UploadedFile::fake()->createWithContent('import.csv', "id,name.de,kcal\napple,Apfel,20\npear,Birne,notnumeric");
    $this->postJson($this->url, compact('code', 'file') + ['version' => catalogSnapshot($this, $code)[0]['importVersion']])->assertUnprocessable();
    expect(app(CatalogRegistry::class)->items($this->workspace->id, $code)['apple']['values']['kcal'])->toBe(52);
});
