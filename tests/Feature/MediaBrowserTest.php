<?php

use App\Models\Article;
use App\Models\MediaAsset;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

test('shows workspace media to workspace members', function () {
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Artikel']);
    $visible = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => $article->id, 'uploaded_by' => $editor->id]);
    $hidden = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => $article->id, 'uploaded_by' => $editor->id]);
    $article->document()->create(['content' => [['type' => 'img', 'asset_id' => $visible->id, 'children' => [['text' => '']]]]]);

    $this->actingAs($viewer)->get(route('media.index', $workspace))
        ->assertOk()->assertInertia(fn ($page) => $page->component('media/index')->has('assets', 2)
        ->missing('assets.0.path'));

    $this->actingAs($editor)->get(route('media.index', $workspace))
        ->assertOk()->assertInertia(fn ($page) => $page->has('assets', 2));
});

test('denies access to workspace media to nonmembers', function () {
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);

    $this->actingAs(User::factory()->create())->get(route('media.index', $workspace))->assertForbidden();
});

test('shows article cover images in the media browser', function () {
    Storage::fake('local');
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Artikel']);
    $workspace->members()->updateExistingPivot($viewer, ['role' => 'editor']);
    $this->actingAs($viewer)->post(route('articles.cover-image.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('cover.png')])->assertRedirect();

    $this->actingAs($viewer)->get(route('media.index', $workspace))
        ->assertOk()->assertInertia(fn ($page) => $page->has('assets', 1)
        ->where('assets.0.kind', 'asset')->where('assets.0.usages.0.id', $article->id));
});

test('lists each document once per image including nested blocks, covers and deleted documents', function () {
    $workspace = Workspace::factory()->create(['name' => 'Medien', 'slug' => 'medien']);
    $otherWorkspace = Workspace::factory()->create(['name' => 'Andere', 'slug' => 'andere']);
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $image = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null]);
    $unused = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null]);
    $article = Article::factory()->for($workspace)->create(['title' => 'Bild und Cover', 'cover_media_id' => $image->id]);
    $deleted = Article::factory()->for($workspace)->create(['title' => 'Papierkorb']);
    Article::factory()->for($workspace)->create(['title' => 'Ohne Inhalt']);
    $foreign = Article::factory()->for($otherWorkspace)->create(['title' => 'Fremder Workspace']);
    $nestedImage = ['type' => 'img', 'asset_id' => (string) $image->id, 'children' => [['text' => '']]];
    $article->document()->create(['content' => [['type' => 'blockquote', 'children' => [$nestedImage, $nestedImage]]]]);
    $deleted->document()->create(['content' => [$nestedImage]]);
    $foreign->document()->create(['content' => [$nestedImage]]);
    $deleted->delete();

    $this->actingAs($viewer)->get(route('media.index', $workspace))->assertOk()->assertInertia(fn ($page) => $page
        ->where('assets', function ($assets) use ($image, $unused, $article, $deleted): bool {
            $byId = collect($assets)->keyBy('id');

            return $byId[$image->id]['usages'] === [
                ['id' => $article->id, 'title' => 'Bild und Cover', 'deleted' => false],
                ['id' => $deleted->id, 'title' => 'Papierkorb', 'deleted' => true],
            ] && $byId[$unused->id]['usages'] === [];
        }));
});

test('workspace editors can upload images that workspace viewers can browse', function () {
    Storage::fake('local');
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);

    $this->actingAs($editor)->post(route('media.upload', $workspace), ['image' => UploadedFile::fake()->image('bild.png')])->assertRedirect();
    $asset = MediaAsset::query()->where('workspace_id', $workspace->id)->firstOrFail();
    expect($asset->article_id)->toBeNull();
    Storage::disk('local')->assertExists($asset->path);
    $this->actingAs($viewer)->get(route('media.index', $workspace))->assertOk()->assertInertia(fn ($page) => $page->has('assets', 1)->where('assets.0.id', $asset->id));
    $this->get(route('media.preview', [$workspace, $asset]))->assertOk();
    $this->post(route('media.upload', $workspace), ['image' => UploadedFile::fake()->image('no.png')])->assertForbidden();
    $this->actingAs(User::factory()->create())->get(route('media.preview', [$workspace, $asset]))->assertForbidden();
});

test('prevents deleting used media and deletes unused media', function () {
    Storage::fake('local');
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Bild']);
    $path = UploadedFile::fake()->image('bild.png')->store('media-assets', 'local');
    $asset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null, 'uploaded_by' => $editor->id, 'path' => $path]);
    $article->document()->create(['content' => [['type' => 'img', 'asset_id' => $asset->id, 'children' => [['text' => '']]]]]);

    $this->actingAs($editor)->delete(route('media.destroy', [$workspace, $asset]))->assertSessionHasErrors('media');
    $this->assertModelExists($asset);
    Storage::disk('local')->assertExists($path);
    $article->delete();
    $this->delete(route('media.destroy', [$workspace, $asset]))->assertSessionHasErrors('media');
    $article->restore();
    $article->document->update(['content' => []]);
    $this->delete(route('media.destroy', [$workspace, $asset]))->assertRedirect();
    $this->assertModelMissing($asset);
});

test('article deletion does not delete media records', function () {
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Bild']);
    $asset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => $article->id]);

    $article->forceDelete();

    expect($asset->fresh()->article_id)->toBeNull();
});

test('only workspace members can list media for the picker', function () {
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $member = User::factory()->create();
    $workspace->members()->attach($member, ['role' => 'viewer']);
    $asset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null]);
    $other = Workspace::factory()->create(['name' => 'Other', 'slug' => 'other']);
    MediaAsset::factory()->create(['workspace_id' => $other->id, 'article_id' => null]);

    $this->actingAs($member)->getJson(route('media.options', $workspace))
        ->assertOk()->assertJsonCount(1, 'assets')->assertJsonPath('assets.0.id', $asset->id)->assertJsonMissingPath('assets.0.path');
    $this->actingAs(User::factory()->create())->getJson(route('media.options', $workspace))->assertForbidden();
});

test('an editor can select an existing workspace image as a cover', function () {
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Artikel']);
    $asset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null]);
    $other = Workspace::factory()->create(['name' => 'Other', 'slug' => 'other']);
    $foreign = MediaAsset::factory()->create(['workspace_id' => $other->id, 'article_id' => null]);

    $this->actingAs($viewer)->put(route('articles.cover-image.select', [$workspace, $article]), ['media_asset_id' => $asset->id])->assertForbidden();
    $this->actingAs($editor)->put(route('articles.cover-image.select', [$workspace, $article]), ['media_asset_id' => $foreign->id])->assertNotFound();
    $this->put(route('articles.cover-image.select', [$workspace, $article]), ['media_asset_id' => $asset->id])->assertRedirect();
    expect($article->fresh()->cover_media_id)->toBe($asset->id)->and($article->fresh()->cover_image_path)->toBe($asset->path);
});
