<?php

use App\Models\Article;
use App\Models\Collection;
use App\Models\User;
use App\Models\Workspace;
use App\Services\FormulaService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

function duplicateFixture(): array
{
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($user, ['role' => 'editor']);
    $collection = $workspace->collections()->create(['name' => 'Sammlung']);
    $workspace->navigationNodes()->create(['navigable_type' => Collection::class, 'navigable_id' => $collection->id]);
    $view = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Tabelle', 'presentation_type' => 'table', 'query_definition' => ['sorts' => []]]);

    return [$user, $workspace, $collection, $view];
}

test('duplicates a collection with data and remaps formula references', function () {
    [$user, $workspace, $collection, $view] = duplicateFixture();
    $number = $collection->properties()->create(['name' => 'Zahl', 'key' => 'zahl', 'type' => 'number']);
    $view->columns()->create(['property_id' => $number->id]);
    $this->actingAs($user)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Formel', 'type' => 'formula', 'expression' => "prop($number->id) * 2"])->assertRedirect();
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $article->document()->create(['content' => []]);
    $article->propertyValues()->forceCreate(['property_id' => $number->id, 'value_number' => 4]);
    $this->actingAs($user)->post(route('collections.duplicate', [$workspace, $collection]))->assertRedirect();
    $copy = $workspace->collections()->where('name', 'Sammlung (Kopie)')->sole();
    $newNumber = $copy->properties()->where('key', 'zahl')->sole();
    $newFormula = $copy->properties()->where('type', 'formula')->sole();
    $newArticle = $copy->articles()->sole();
    expect($newArticle->title)->toBe('Eintrag');
    expect($newArticle->propertyValues()->sole()->property_id)->toBe($newNumber->id);
    expect(app(FormulaService::class)->evaluate($newFormula->formula->expression, $copy, $newArticle))->toEqual(8);
    $this->assertDatabaseHas('property_dependencies', ['property_id' => $newFormula->id, 'depends_on_property_id' => $newNumber->id]);
    $this->assertDatabaseHas('view_columns', ['view_id' => $copy->views()->sole()->id, 'property_id' => $newNumber->id]);
});

test('viewers cannot duplicate a collection', function () {
    [$user, $workspace, $collection] = duplicateFixture();
    $workspace->members()->updateExistingPivot($user, ['role' => 'viewer']);
    $this->actingAs($user)->post(route('collections.duplicate', [$workspace, $collection]))->assertForbidden();
    expect($workspace->collections()->count())->toBe(1);
});

test('duplicates a page with its child pages and collections', function () {
    [$user, $workspace, $collection] = duplicateFixture();
    $parent = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Parent']);
    $parent->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Inhalt']]]]]);
    $node = $workspace->navigationNodes()->create(['navigable_type' => Article::class, 'navigable_id' => $parent->id]);
    $collection->navigationNode->update(['parent_id' => $node->id]);
    $child = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Unterseite']);
    $child->document()->create(['content' => []]);
    $workspace->navigationNodes()->create(['navigable_type' => Article::class, 'navigable_id' => $child->id, 'parent_id' => $node->id]);
    $this->actingAs($user)->post(route('articles.duplicate', [$workspace, $parent]))->assertRedirect();
    $copy = $workspace->articles()->where('title', 'Parent (Kopie)')->sole();
    expect($copy->document->content)->toBe($parent->document->content);
    expect($copy->navigationNode->children()->count())->toBe(2);
    $this->assertDatabaseHas('navigation_nodes', ['parent_id' => $copy->navigationNode->id, 'navigable_type' => Collection::class]);
    expect($workspace->articles()->where('title', 'Unterseite')->count())->toBe(2);
});

test('viewers cannot duplicate pages', function () {
    [$user, $workspace] = duplicateFixture();
    $workspace->members()->updateExistingPivot($user, ['role' => 'viewer']);
    $page = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Seite']);
    $this->actingAs($user)->post(route('articles.duplicate', [$workspace, $page]))->assertForbidden();
});

test('copies selected options, relations and uploaded images independently', function () {
    Storage::fake('local');
    [$user, $workspace, $collection, $view] = duplicateFixture();
    $select = $collection->properties()->create(['name' => 'Auswahl', 'key' => 'select', 'type' => 'select']);
    $option = $select->options()->create(['value' => 'one', 'label' => 'Eins']);
    $relation = $collection->properties()->create(['name' => 'Verknüpfung', 'key' => 'rel', 'type' => 'relation']);
    $first = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'A']);
    $second = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'B']);
    $path = UploadedFile::fake()->image('bild.png')->store('article-cover-images', 'local');
    $first->forceFill(['cover_image_path' => $path])->save();
    $value = $first->propertyValues()->forceCreate(['property_id' => $select->id]);
    $value->options()->attach($option);
    $first->outgoingRelations()->forceCreate(['target_article_id' => $second->id, 'property_id' => $relation->id]);
    $this->actingAs($user)->post(route('collections.duplicate', [$workspace, $collection]))->assertRedirect();
    $copy = $workspace->collections()->where('name', 'Sammlung (Kopie)')->sole();
    $newFirst = $copy->articles()->where('title', 'A')->sole();
    $newSecond = $copy->articles()->where('title', 'B')->sole();
    $newSelect = $copy->properties()->where('key', 'select')->sole();
    expect($newFirst->propertyValues()->sole()->options->sole()->id)->toBe($newSelect->options()->sole()->id);
    expect($newFirst->outgoingRelations()->sole()->target_article_id)->toBe($newSecond->id);
    expect($newFirst->cover_image_path)->not->toBe($path);
    Storage::disk('local')->assertExists([$path, $newFirst->cover_image_path]);
});
