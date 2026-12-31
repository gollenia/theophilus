<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use App\Services\Catalogs\CatalogRegistry;
use App\Services\CollectionChartData;
use App\Services\FormulaService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;

function catalogSnapshot($test, string $code): array
{
    $props = $test->get(route('catalogs.index', [$test->workspace, 'catalog' => $code]))->assertOk()->viewData('page')['props'];

    $catalog = $props['catalogs'][$code];
    $response = $test->getJson($catalog['lookup'].'?manage=1')->assertOk()->assertJsonPath('revision', $catalog['revision']);

    return [$catalog, collect($response->json('managed'))->keyBy('code')];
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

it('provides local country flags, localized names and stable ISO references', function () {
    $this->user->update(['locale' => 'de']);
    [$catalog, $items] = catalogSnapshot($this, 'countries');
    expect($catalog['provided'])->toBeTrue()
        ->and($catalog['name'])->toBe('Länder')
        ->and($catalog['fields'][0]['locked'])->toBeTrue()
        ->and($items)->toHaveCount(249)
        ->and($items['AT']['name'])->toBe('Österreich')
        ->and($items['AT']['otherNames'])->toContain('Austria')
        ->and($items['US']['search'])->toContain('USA')
        ->and($items->has('EU'))->toBeFalse();
    foreach ($items as $code => $item) {
        expect($item['values']['iso_code'])->toBe($code)
            ->and(is_file(public_path($item['image'])))->toBeTrue();
    }
});

it('loads only the referenced country catalog for the English picker', function () {
    $this->user->update(['locale' => 'en']);
    $this->postJson($this->store, ['type' => 'catalog', 'name' => 'Country', 'catalog_id' => 'countries'])->assertRedirect();
    $this->article->propertyValues()->forceCreate(['property_id' => $this->collection->properties()->sole()->id, 'value_text' => 'AT']);
    $this->get(route('collections.show', [$this->workspace, $this->collection]))->assertOk()->assertInertia(fn ($page) => $page
        ->where('catalogs.countries.items.AT.name', 'Austria')
        ->where('catalogs.countries.items.AT.image', '/build/countries/AT.svg')
        ->missing('catalogs.countries.items.DE')->missing('catalogs.ingredients.items'));
});

it('shares localized ingredient synonyms across the manager and picker after renaming', function () {
    $this->user->update(['locale' => 'de']);
    [$catalog, $items] = catalogSnapshot($this, 'ingredients');
    $this->postJson($this->url, [
        'code' => 'ingredients', 'version' => $catalog['version'],
        'entries' => [['id' => 'egg', 'version' => $items['egg']['version'], 'names' => ['de' => 'Hühnerei']]],
    ])->assertRedirect();

    $egg = catalogSnapshot($this, 'ingredients')[1]['egg'];
    expect($egg['search'])->toContain('Ei', 'Eier', 'Hühnerei')
        ->and($egg['otherNames'])->toContain('egg');

    $this->postJson($this->store, ['type' => 'catalog', 'name' => 'Ingredient', 'catalog_id' => 'ingredients'])->assertRedirect();
    $this->get(route('collections.show', [$this->workspace, $this->collection]))
        ->assertOk()->assertInertia(fn ($page) => $page->has('catalogs.ingredients.items', 0)->has('catalogs.ingredients.lookup'));
    $url = route('catalogs.lookup', [$this->workspace, 'ingredients']);
    $this->getJson($url)->assertOk()
        ->assertJsonPath('items.egg.search', $egg['search'])
        ->assertJsonPath('items.egg.otherNames', $egg['otherNames'])
        ->assertJsonMissingPath('items.egg.local');
    $this->actingAs(User::factory()->create())->getJson($url)->assertForbidden();
});

it('keeps package overrides scoped and restores names', function () {
    $registry = app(CatalogRegistry::class);
    $original = $registry->items($this->workspace->id, 'ingredients')['apple'];
    expect($original['image'])->toEndWith('apple.webp');
    expect(array_column($registry->definition($this->workspace->id, 'ingredients')['fields'], 'reference', 'key'))
        ->toBe(['family' => 'self', 'parent' => 'self']);
    expect($original['values']['family'])->toBe('fruits');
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
    $this->postJson($this->url, ['code' => $code, 'toggle' => 'apple', 'version' => catalogSnapshot($this, $code)[1]['apple']['version']])->assertRedirect();
    expect(catalogSnapshot($this, $code)[1]['apple']['disabled'])->toBeTrue();
    $check(52);
    $this->postJson($this->store, ['type' => 'formula', 'name' => 'Kcal', 'expression' => 'catalog('.$p->id.', "kcal")'])->assertRedirect();
    $this->patchJson(route('collections.properties.update', [$w, $c, $p]), ['name' => 'Food', 'multiple' => true])->assertUnprocessable();
    expect($p->fresh()->configuration['multiple'])->toBeFalse();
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
    $this->get(route('catalogs.index', [$this->workspace]))->assertOk()->assertInertia(fn ($page) => $page->component('catalogs/index')->missing('items')->has('catalogs.ingredients.lookup')->where('active', 'ingredients'));
    $this->postJson($this->store, ['type' => 'catalog', 'name' => 'Ingredient', 'catalog_id' => 'ingredients'])->assertRedirect();
    $this->article->propertyValues()->forceCreate(['property_id' => $this->collection->properties()->sole()->id, 'value_text' => 'apple']);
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

it('disables package entries per workspace without losing references or accepting stale edits', function () {
    $id = $this->workspace->id;
    $registry = app(CatalogRegistry::class);
    $toggle = ['code' => 'ingredients', 'toggle' => 'apple'];
    $this->postJson($this->url, $toggle)->assertRedirect();
    $item = catalogSnapshot($this, 'ingredients')[1]['apple'];
    expect($item['disabled'])->toBeTrue();
    $registry->check($id, 'ingredients', 'apple', 'apple');
    expect(fn () => $registry->check($id, 'ingredients', 'apple'))->toThrow(ValidationException::class);
    $other = Workspace::create(['name' => 'Other', 'slug' => 'other']);
    $registry->check($other->id, 'ingredients', 'apple');
    $this->postJson($this->url, $toggle)->assertUnprocessable();
    $this->postJson($this->url, $toggle + ['version' => $item['version']])->assertRedirect();
    $registry->check($id, 'ingredients', 'apple');
    $this->postJson($this->url, ['code' => 'ingredients', 'remove' => 'apple'])->assertForbidden();
    $this->postJson($this->url, ['code' => 'ingredients', 'toggle' => 'not-a-real-ingredient'])->assertUnprocessable();
});

it('shares only catalog navigation targets for member workspaces and skips package overrides', function () {
    $private = Workspace::create(['name' => 'Private', 'slug' => 'private']);
    $second = Workspace::create(['name' => 'Second', 'slug' => 'second']);
    $second->members()->attach($this->user, ['role' => 'viewer']);
    $this->postJson($this->url, ['name' => 'Food'])->assertRedirect();
    $this->postJson($this->url, ['code' => 'ingredients', 'toggle' => 'apple'])->assertRedirect();
    DB::table('catalogs')->insert(['workspace_id' => $private->id, 'code' => 'secret', 'name' => 'Private', 'fields' => '[]']);
    $links = collect($this->get(route('catalogs.index', [$this->workspace]))->assertOk()->viewData('page')['props']['catalogNavigation']);
    $memberships = $this->user->workspaces()->pluck('workspaces.id')->sort()->values()->all();
    expect($links->where('code', 'ingredients')->pluck('workspace_id')->sort()->values()->all())->toBe($memberships);
    expect($links->whereNotIn('code', ['ingredients', 'countries'])->sole()['workspace_id'])->toBe($this->workspace->id);
    expect($links->where('slug', 'team')->pluck('name')->all())->toContain('Food');
    expect($links->where('slug', 'second')->pluck('code')->all())->toEqualCanonicalizing(['ingredients', 'countries']);
    expect($links->pluck('slug')->all())->not->toContain('private');
    expect($links->first())->not->toHaveKeys(['fields', 'items']);
});

it('preserves catalog IDs across cardinality changes and validates every selection', function () {
    $this->postJson($this->url, ['name' => 'Places', 'entries' => [
        ['id' => 'a', 'names' => ['en' => 'Jerusalem']],
        ['id' => 'b', 'names' => ['en' => 'Nazareth']],
    ]])->assertRedirect();
    $code = DB::table('catalogs')->sole()->code;
    $this->postJson($this->store, ['type' => 'catalog', 'name' => 'Places', 'catalog_id' => $code])->assertRedirect();
    $property = $this->collection->properties()->sole();
    $edit = route('collections.properties.update', [$this->workspace, $this->collection, $property]);
    $url = route('collections.cells.update', [$this->workspace, $this->collection, $this->article, $property]);
    $put = fn ($revision, $value) => $this->putJson($url, compact('revision', 'value') + ['catalog_ids' => ['value' => $code]]);
    $put(0, ['a', 'b'])->assertUnprocessable();
    $put(0, 'a')->assertOk();
    $this->patchJson($edit, ['name' => 'Places', 'multiple' => true])->assertOk();
    expect($property->values()->sole()->value_text)->toBe('a');
    $put(1, ['a', 'a'])->assertUnprocessable();
    $put(1, ['a', 'unknown'])->assertUnprocessable();
    $put(1, ['b', 'a'])->assertOk();
    $this->patchJson($edit, ['name' => 'Places', 'multiple' => false])->assertUnprocessable();
    expect($property->values()->sole()->value_text)->toBe('["b","a"]');
    expect(app(FormulaService::class)->evaluate('prop('.$property->id.')', $this->collection->fresh(), $this->article->fresh()))->toBe('Nazareth, Jerusalem');
    $this->postJson($this->url, ['code' => $code, 'toggle' => 'a', 'version' => catalogSnapshot($this, $code)[1]['a']['version']])->assertRedirect();
    $put(2, ['a'])->assertOk();
    $put(3, [])->assertOk();
    $put(4, ['a'])->assertUnprocessable();
    $put(4, ['b'])->assertOk();
    $this->patchJson($edit, ['name' => 'Places', 'multiple' => false])->assertOk();
    expect($property->values()->sole()->value_text)->toBe('b');
});

it('switches selection mode without losing option assignments', function () {
    $this->postJson($this->store, ['type' => 'select', 'name' => 'Choice', 'multiple' => true, 'options' => ['A', 'B']])->assertRedirect();
    $property = $this->collection->properties()->sole();
    $ids = $property->options()->pluck('id')->all();
    $edit = route('collections.properties.update', [$this->workspace, $this->collection, $property]);
    $url = route('collections.cells.update', [$this->workspace, $this->collection, $this->article, $property]);
    $this->putJson($url, ['revision' => 0, 'option_ids' => $ids, 'option_id' => null])->assertOk();
    $this->patchJson($edit, ['name' => 'Choice', 'multiple' => false])->assertUnprocessable();
    $this->putJson($url, ['revision' => 1, 'option_ids' => [$ids[1]]])->assertOk();
    $this->patchJson($edit, ['name' => 'Choice', 'multiple' => false])->assertOk();
    expect($property->refresh()->type)->toBe('select');
    expect($property->values()->sole()->options()->sole()->id)->toBe($ids[1]);
    $this->patchJson($edit, ['name' => 'Choice', 'multiple' => true])->assertOk();
    expect($property->refresh()->type)->toBe('multi_select');
});

it('limits relations to one target only when requested', function () {
    $this->postJson($this->store, ['type' => 'relation', 'name' => 'Pages', 'multiple' => false])->assertRedirect();
    $property = $this->collection->properties()->sole();
    $targets = Article::factory()->count(2)->create(['workspace_id' => $this->workspace->id, 'title' => 'Page'])->modelKeys();
    $edit = route('collections.properties.update', [$this->workspace, $this->collection, $property]);
    $url = route('collections.cells.update', [$this->workspace, $this->collection, $this->article, $property]);
    $this->putJson($url, ['revision' => 0, 'article_ids' => $targets])->assertUnprocessable();
    $this->patchJson($edit, ['name' => 'Pages', 'multiple' => true])->assertOk();
    $this->putJson($url, ['revision' => 0, 'article_ids' => $targets])->assertOk();
    $this->patchJson($edit, ['name' => 'Pages', 'multiple' => false])->assertUnprocessable();
});

it('reserves the spelling of catalog codes across requests, imports and soft deletes', function () {
    $entry = ['id' => 'Apple', 'names' => ['de' => 'Apfel']];
    $this->postJson($this->url, ['name' => 'Food', 'entries' => [$entry]])->assertRedirect();
    $code = DB::table('catalogs')->sole()->code;
    $variant = ['id' => 'apple', 'names' => ['de' => 'Neu']];
    $this->postJson($this->url, ['code' => $code, 'entries' => [$variant]])->assertUnprocessable();
    [$catalog, $items] = catalogSnapshot($this, $code);
    $file = UploadedFile::fake()->createWithContent('food.csv', "id,name.de\npear,Birne\nAPPLE,Neu");
    $this->postJson($this->url, compact('code', 'file') + ['version' => $catalog['importVersion']])->assertUnprocessable();
    expect(DB::table('catalog_entries')->sole()->code)->toBe('Apple');
    $this->postJson($this->url, ['code' => $code, 'remove' => 'Apple', 'version' => $items['Apple']['version']])->assertRedirect();
    $this->postJson($this->url, ['code' => $code, 'entries' => [$variant]])->assertUnprocessable();
    $this->postJson($this->url, ['name' => 'Other', 'entries' => [$variant]])->assertRedirect();
});

it('enforces case insensitive catalog uniqueness in the database', function () {
    $this->postJson($this->url, ['name' => 'Food', 'fields' => [$this->field], 'entries' => [$this->entry]])->assertRedirect();
    expect(fn () => DB::table('catalog_entries')->insert([
        'catalog_id' => DB::table('catalogs')->sole()->id, 'code' => 'APPLE', 'names' => '{}', 'attributes' => '{}',
    ]))->toThrow(UniqueConstraintViolationException::class);
});

it('includes only selected direct and repeated items and refreshes the lookup revision', function () {
    $this->postJson($this->store, ['type' => 'catalog', 'name' => 'Countries', 'catalog_id' => 'countries', 'multiple' => true])->assertRedirect();
    $this->postJson($this->store, ['type' => 'repeater', 'name' => 'Places', 'fields' => [
        ['key' => 'country', 'label' => 'Country', 'type' => 'catalog', 'catalog_id' => 'countries'],
    ]])->assertRedirect()->assertSessionHasNoErrors();
    $fields = $this->collection->properties()->get()->keyBy('type');
    $this->article->propertyValues()->forceCreate(['property_id' => $fields['catalog']->id, 'value_text' => '["AT","IT"]']);
    $this->article->propertyValues()->forceCreate(['property_id' => $fields['repeater']->id, 'value_text' => '[{"country":"DE"},{"country":"AT"}]']);
    $url = route('articles.show', [$this->workspace, $this->article]);
    $page = $this->get($url)->assertOk()->viewData('page')['props']['propertyInspector']['catalogs']['countries'];
    expect($page['items'])->toHaveCount(3)->toHaveKeys(['AT', 'DE', 'IT']);
    expect($page['items']['AT'])->not->toHaveKeys(['search', 'otherNames', 'local', 'names']);
    $this->getJson($page['lookup'])->assertOk()->assertJsonCount(249, 'items')->assertJsonPath('revision', $page['revision']);
    $this->postJson($this->url, ['code' => 'countries', 'entries' => [['id' => 'AT', 'version' => catalogSnapshot($this, 'countries')[1]['AT']['version'], 'names' => ['de' => 'Austria']]]])->assertRedirect()->assertSessionHasNoErrors();
    $this->getJson($page['lookup'])->assertOk()->assertJsonPath('items.AT.name', 'Austria')->assertJsonMissing(['revision' => $page['revision']]);
});

it('loads only catalog metadata and supplements matching picker snapshots', function () {
    $this->postJson($this->url, ['name' => 'Food', 'fields' => [$this->field], 'entries' => [$this->entry]])->assertRedirect();
    $code = DB::table('catalogs')->sole()->code;
    DB::flushQueryLog();
    DB::enableQueryLog();
    $props = $this->get(route('catalogs.index', [$this->workspace, 'catalog' => $code]))->assertOk()->viewData('page')['props'];
    $queries = DB::getQueryLog();
    DB::disableQueryLog();
    expect(implode(' ', array_column($queries, 'query')))->not->toContain('catalog_entries');
    $catalog = $props['catalogs'][$code];
    expect($props)->not->toHaveKey('items');
    expect($catalog)->not->toHaveKey('items');
    $url = $catalog['lookup'].'?manage=1&base='.$catalog['revision'];
    $item = $this->getJson($url)->assertOk()->assertJsonPath('userId', $this->user->id)
        ->assertJsonMissingPath('managed')->assertJsonMissingPath('details.0.values')
        ->assertJsonPath('details.0.code', 'apple')->json('details.0');
    $this->postJson($this->url, ['code' => $code, 'remove' => 'apple', 'version' => $item['version']])->assertRedirect()->assertSessionHasNoErrors();
    $this->getJson($url)->assertOk()->assertJsonMissingPath('details')->assertJsonStructure(['managed'])
        ->assertJsonMissing(['revision' => $catalog['revision']]);
});

it('customizes and resets workspace catalog icons without invalidating the entries', function () {
    $this->postJson($this->url, ['name' => 'Food'])->assertRedirect();
    $catalog = DB::table('catalogs')->sole();
    $url = route('catalogs.updateIcon', [$this->workspace, $catalog->code]);
    $link = fn () => collect($this->get(route('catalogs.index', [$this->workspace]))->assertOk()->viewData('page')['props']['catalogNavigation'])->firstWhere('code', $catalog->code);
    $this->patchJson($url, ['icon_type' => 'lucide', 'icon' => 'Apple', 'icon_color' => 'red'])->assertRedirect();
    expect($link())->toMatchArray(['custom' => true, 'icon' => 'Apple', 'icon_type' => 'lucide', 'icon_color' => 'red']);
    $this->patchJson($url, ['icon_type' => 'emoji', 'icon' => '🍎'])->assertRedirect();
    expect($link())->toMatchArray(['icon' => '🍎', 'icon_type' => 'emoji', 'icon_color' => null]);
    $this->patchJson($url, ['icon_type' => null, 'icon' => null])->assertRedirect();
    expect($link())->toMatchArray(['icon' => null, 'icon_type' => null, 'icon_color' => null]);
    expect(DB::table('catalogs')->sole()->revision)->toBe($catalog->revision);
});

it('limits icon changes to editable custom catalogs in this workspace', function () {
    $this->postJson($this->url, ['name' => 'Food'])->assertRedirect();
    $code = DB::table('catalogs')->sole()->code;
    $url = route('catalogs.updateIcon', [$this->workspace, $code]);
    $icon = ['icon_type' => 'lucide', 'icon' => 'Apple'];
    $this->patchJson($url, $icon + ['icon_color' => 'invalid'])->assertUnprocessable();
    $this->patchJson($url, ['icon_type' => 'lucide'])->assertUnprocessable();
    $this->postJson($this->url, ['code' => 'ingredients', 'toggle' => 'apple'])->assertRedirect();
    $this->patchJson(route('catalogs.updateIcon', [$this->workspace, 'ingredients']), $icon)->assertNotFound();
    $other = Workspace::factory()->create(['name' => 'Second', 'slug' => 'second']);
    $other->members()->attach($this->user, ['role' => 'editor']);
    $this->patchJson(route('catalogs.updateIcon', [$other, $code]), $icon)->assertNotFound();
    $this->workspace->members()->updateExistingPivot($this->user, ['role' => 'viewer']);
    $this->patchJson($url, $icon)->assertForbidden();
    expect(DB::table('catalogs')->where('code', $code)->sole()->icon)->toBeNull();
});
