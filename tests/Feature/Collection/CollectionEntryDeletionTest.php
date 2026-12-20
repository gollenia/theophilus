<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;

function deletionFixture(string $role = 'owner'): array
{
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($user, ['role' => $role]);
    $collection = $workspace->collections()->create(['name' => 'Einträge']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $article->document()->create(['content' => []]);

    return [$user, $workspace, $collection, $article];
}

test('owners can delete a collection entry and remain on the collection page', function () {
    [$user, $workspace, $collection, $article] = deletionFixture();
    $property = $collection->properties()->create(['name' => 'Text', 'key' => 'text', 'type' => 'text']);
    $article->propertyValues()->forceCreate(['property_id' => $property->id, 'value_text' => 'Wert']);
    $this->actingAs($user)->from(route('collections.show', [$workspace, $collection]))
        ->delete(route('collections.entries.destroy', [$workspace, $collection, $article]))
        ->assertRedirect(route('collections.show', [$workspace, $collection]));
    $this->assertSoftDeleted($article);
    $this->assertDatabaseHas('property_values', ['article_id' => $article->id, 'property_id' => $property->id]);
});

test('a fetch delete returns no redirect and keeps the collection and other entries intact', function () {
    [$user, $workspace, $collection, $article] = deletionFixture();
    $other = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Weiterer Eintrag']);

    $this->actingAs($user)->from(route('collections.show', [$workspace, $collection]))
        ->deleteJson(route('collections.entries.destroy', [$workspace, $collection, $article]))
        ->assertNoContent();

    $this->assertModelExists($collection);
    $this->assertNotSoftDeleted($other);
    $this->assertSoftDeleted($article);
});

test('a regular delete redirects using get rather than repeating the delete', function () {
    [$user, $workspace, $collection, $article] = deletionFixture();

    $this->actingAs($user)->from(route('collections.show', [$workspace, $collection]))
        ->delete(route('collections.entries.destroy', [$workspace, $collection, $article]))
        ->assertStatus(303)->assertRedirect(route('collections.show', [$workspace, $collection]));

    $this->assertModelExists($collection);
});

test('non owners cannot delete a collection entry', function (string $role) {
    [$user, $workspace, $collection, $article] = deletionFixture($role);
    $this->actingAs($user)->delete(route('collections.entries.destroy', [$workspace, $collection, $article]))->assertForbidden();
    $this->assertNotSoftDeleted($article);
})->with(['editor', 'viewer']);

test('a user outside the workspace cannot delete an entry', function () {
    [, $workspace, $collection, $article] = deletionFixture();
    $this->actingAs(User::factory()->create())->delete(route('collections.entries.destroy', [$workspace, $collection, $article]))->assertForbidden();
    $this->assertNotSoftDeleted($article);
});

test('rejects an article from another collection', function () {
    [$user, $workspace, $collection, $article] = deletionFixture();
    $other = $workspace->collections()->create(['name' => 'Andere']);
    $this->actingAs($user)->delete(route('collections.entries.destroy', [$workspace, $other, $article]))->assertNotFound();
    $this->assertNotSoftDeleted($article);
});

test('rejects a collection from another workspace', function () {
    [$user, , $collection, $article] = deletionFixture();
    $other = Workspace::query()->create(['name' => 'Andere', 'slug' => 'andere']);
    $this->actingAs($user)->delete(route('collections.entries.destroy', [$other, $collection, $article]))->assertNotFound();
    $this->assertNotSoftDeleted($article);
});
