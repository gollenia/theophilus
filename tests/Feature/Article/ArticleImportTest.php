<?php

use App\Models\Article;
use App\Models\Collection;
use App\Models\NavigationNode;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\UploadedFile;

function importFixture(string $role = 'editor'): array
{
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => fake()->unique()->slug()]);
    $workspace->members()->attach($user, ['role' => $role]);
    $parent = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Übergeordnet']);
    $node = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $parent->id, 'position' => 0]);

    return [$user, $workspace, $node];
}

test('imports markdown as an editable child document', function () {
    [$user, $workspace, $parent] = importFixture();
    $response = $this->actingAs($user)->post(route('articles.import', $workspace), [
        'parent_id' => $parent->id,
        'file' => UploadedFile::fake()->createWithContent('Predigt.md', "# Hoffnung\n\nEin **starker** Text."),
    ]);
    $article = $workspace->articles()->where('title', 'Predigt')->sole();
    $response->assertRedirect(route('articles.show', [$workspace, $article]));
    $this->assertDatabaseHas('navigation_nodes', ['workspace_id' => $workspace->id, 'navigable_id' => $article->id, 'navigable_type' => Article::class, 'parent_id' => $parent->id]);
    $content = $article->document->content;
    expect($content[0]['type'])->toBe('h1')->and($content[0]['children'][0]['text'])->toBe('Hoffnung')
        ->and($content[1]['children'][1])->toMatchArray(['text' => 'starker', 'bold' => true]);
});

test('imports plain text as paragraphs without interpreting markdown', function () {
    [$user, $workspace, $parent] = importFixture();
    $this->actingAs($user)->post(route('articles.import', $workspace), [
        'parent_id' => $parent->id,
        'file' => UploadedFile::fake()->createWithContent('Notizen.txt', "# Erster\nZweiter"),
    ])->assertRedirect()->assertSessionHasNoErrors();
    $content = $workspace->articles()->where('title', 'Notizen')->sole()->document->content;
    expect($content[0]['type'])->toBe('p')->and($content[0]['children'][0]['text'])->toBe('# Erster')
        ->and($content[1]['children'][0]['text'])->toBe('Zweiter');
});

test('viewers and other workspaces cannot import into a document', function () {
    [$viewer, $workspace, $parent] = importFixture('viewer');
    $file = fn () => UploadedFile::fake()->createWithContent('Test.txt', 'Inhalt');
    $this->actingAs($viewer)->post(route('articles.import', $workspace), ['parent_id' => $parent->id, 'file' => $file()])->assertForbidden();
    $this->actingAs($viewer)->post(route('articles.import', $workspace), [])->assertForbidden();
    [$editor, $otherWorkspace] = importFixture();
    $this->actingAs($editor)->post(route('articles.import', $otherWorkspace), ['parent_id' => $parent->id, 'file' => $file()])->assertNotFound();
});

test('rejects invalid files and does not create partial documents', function () {
    [$user, $workspace, $parent] = importFixture();
    $this->actingAs($user)->post(route('articles.import', $workspace), ['parent_id' => $parent->id, 'file' => UploadedFile::fake()->createWithContent('Test.pdf', 'Inhalt')])->assertSessionHasErrors('file');
    $this->actingAs($user)->post(route('articles.import', $workspace), ['parent_id' => $parent->id, 'file' => UploadedFile::fake()->create('Gross.txt', 2049, 'text/plain')])->assertSessionHasErrors('file');
    $this->actingAs($user)->post(route('articles.import', $workspace), ['parent_id' => $parent->id, 'file' => UploadedFile::fake()->createWithContent('Test.md', '<script>bad</script>')])->assertSessionHasErrors('file');
    $this->actingAs($user)->post(route('articles.import', $workspace), ['parent_id' => $parent->id, 'file' => UploadedFile::fake()->createWithContent('Test.txt', "Hello\0binary")])->assertSessionHasErrors('file');
    expect($workspace->articles()->count())->toBe(1);
});

test('imports into a database as an entry', function () {
    [$user, $workspace] = importFixture();
    $collection = Collection::factory()->create(['workspace_id' => $workspace->id, 'name' => 'Datenbank']);
    $node = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Collection::class, 'navigable_id' => $collection->id, 'position' => 1]);
    $this->actingAs($user)->post(route('collections.properties.store', [$workspace, $collection]), ['name' => 'Status', 'type' => 'status'])->assertRedirect()->assertSessionHasNoErrors();
    $property = $collection->properties()->where('type', 'status')->sole();
    $this->actingAs($user)->post(route('articles.import', $workspace), ['parent_id' => $node->id, 'file' => UploadedFile::fake()->createWithContent('Test.md', 'Text')])->assertRedirect()->assertSessionHasNoErrors();
    $entry = $collection->articles()->sole();
    expect($entry->title)->toBe('Test')->and($entry->document->content[0]['children'][0]['text'])->toBe('Text')->and($entry->navigationNode)->toBeNull();
    expect($entry->propertyValues()->where('property_id', $property->id)->sole()->options()->sole()->label)->toBe('Nicht begonnen');
});
