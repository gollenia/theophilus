<?php

use App\Models\Article;
use App\Models\MediaAsset;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

function coverImageFixture(string $role = 'editor'): array
{
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($user, ['role' => $role]);
    $collection = $workspace->collections()->create(['name' => 'Sammlung']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $article->document()->create(['content' => []]);

    return [$user, $workspace, $article];
}

test('an editor can upload replace view and remove a collection entry image', function () {
    Storage::fake('local');
    [$user, $workspace, $article] = coverImageFixture();
    $this->actingAs($user)->post(route('articles.cover-image.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('first.jpg')])->assertRedirect();
    $first = $article->fresh()->cover_image_path;
    Storage::disk('local')->assertExists($first);
    $this->actingAs($user)->get(route('articles.cover-image.show', [$workspace, $article]))->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
    $this->actingAs($user)->post(route('articles.cover-image.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('second.png')])->assertRedirect();
    $second = $article->fresh()->cover_image_path;
    expect($second)->not->toBe($first);
    Storage::disk('local')->assertExists($first);
    Storage::disk('local')->assertExists($second);
    $this->actingAs($user)->delete(route('articles.cover-image.destroy', [$workspace, $article]))->assertRedirect();
    expect($article->fresh()->cover_image_path)->toBeNull();
    Storage::disk('local')->assertExists($second);
    $this->actingAs($user)->get(route('articles.cover-image.show', [$workspace, $article]))->assertNotFound();
});

test('invalid and oversized images are rejected without replacing the existing image', function ($file) {
    Storage::fake('local');
    [$user, $workspace, $article] = coverImageFixture();
    $this->actingAs($user)->post(route('articles.cover-image.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('original.png')])->assertRedirect();
    $original = $article->fresh()->cover_image_path;
    $this->actingAs($user)->postJson(route('articles.cover-image.store', [$workspace, $article]), ['image' => $file])->assertUnprocessable()->assertJsonValidationErrors('image');
    expect($article->fresh()->cover_image_path)->toBe($original);
    Storage::disk('local')->assertExists($original);
})->with([fn () => UploadedFile::fake()->create('bad.pdf', 1, 'application/pdf'), fn () => UploadedFile::fake()->image('large.jpg')->size(10241)]);

test('viewers may view but cannot change an image', function () {
    Storage::fake('local');
    [$user, $workspace, $article] = coverImageFixture('viewer');
    $path = UploadedFile::fake()->image('cover.png')->store('article-cover-images', 'local');
    $article->forceFill(['cover_image_path' => $path])->save();
    $this->actingAs($user)->get(route('articles.cover-image.show', [$workspace, $article]))->assertOk();
    $this->actingAs($user)->post(route('articles.cover-image.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('other.png')])->assertForbidden();
    $this->actingAs($user)->delete(route('articles.cover-image.destroy', [$workspace, $article]))->assertForbidden();
    Storage::disk('local')->assertExists($path);
});

test('users outside the workspace cannot view or change the image', function () {
    Storage::fake('local');
    [, $workspace, $article] = coverImageFixture();
    $path = UploadedFile::fake()->image('cover.png')->store('article-cover-images', 'local');
    $article->forceFill(['cover_image_path' => $path])->save();
    $this->actingAs(User::factory()->create())->get(route('articles.cover-image.show', [$workspace, $article]))->assertForbidden();
    $this->delete(route('articles.cover-image.destroy', [$workspace, $article]))->assertForbidden();
    Storage::disk('local')->assertExists($path);
});

test('an editor can upload view and remove a regular article image', function () {
    Storage::fake('local');
    [$user, $workspace, $article] = coverImageFixture();
    $article->forceFill(['collection_id' => null])->save();
    $this->actingAs($user)->get(route('articles.show', [$workspace, $article]))
        ->assertOk()->assertInertia(fn ($page) => $page->where('canEditCoverImage', true));
    $this->post(route('articles.cover-image.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('cover.png')])->assertRedirect();
    $path = $article->fresh()->cover_image_path;
    Storage::disk('local')->assertExists($path);
    $this->get(route('articles.cover-image.show', [$workspace, $article]))->assertOk();
    $this->delete(route('articles.cover-image.destroy', [$workspace, $article]))->assertRedirect();
    expect($article->fresh()->cover_image_path)->toBeNull();
    Storage::disk('local')->assertExists($path);
});

test('a viewer cannot change a regular article image', function () {
    Storage::fake('local');
    [$user, $workspace, $article] = coverImageFixture('viewer');
    $article->forceFill(['collection_id' => null])->save();
    $path = UploadedFile::fake()->image('cover.png')->store('article-cover-images', 'local');
    $article->forceFill(['cover_image_path' => $path])->save();

    $this->actingAs($user)->get(route('articles.show', [$workspace, $article]))
        ->assertOk()->assertInertia(fn ($page) => $page->where('canEditCoverImage', false));
    $this->get(route('articles.cover-image.show', [$workspace, $article]))->assertOk();
    $this->post(route('articles.cover-image.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('other.png')])->assertForbidden();
    $this->delete(route('articles.cover-image.destroy', [$workspace, $article]))->assertForbidden();
    Storage::disk('local')->assertExists($path);
});

test('an editor can save a focal point and changing or removing the image resets it', function () {
    Storage::fake('local');
    [$user, $workspace, $article] = coverImageFixture();
    $this->actingAs($user)->post(route('articles.cover-image.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('first.png')])->assertRedirect();
    $assetId = $article->fresh()->cover_media_id;
    $this->patch(route('articles.cover-image.focus', [$workspace, $article]), ['x' => 17, 'y' => 81, 'cover_media_id' => $assetId])->assertRedirect();
    expect($article->fresh()->cover_focus_x)->toBe(17)->and($article->fresh()->cover_focus_y)->toBe(81);
    $this->get(route('articles.show', [$workspace, $article]))->assertInertia(fn ($page) => $page->where('article.cover_focus_x', 17)->where('article.cover_focus_y', 81));
    $this->put(route('articles.cover-image.select', [$workspace, $article]), ['media_asset_id' => $assetId])->assertRedirect();
    expect($article->fresh()->cover_focus_x)->toBe(17)->and($article->fresh()->cover_focus_y)->toBe(81);
    $newAsset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null]);
    $this->put(route('articles.cover-image.select', [$workspace, $article]), ['media_asset_id' => $newAsset->id])->assertRedirect();
    expect($article->fresh()->cover_focus_x)->toBe(50)->and($article->fresh()->cover_focus_y)->toBe(50);
    $this->post(route('articles.cover-image.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('other.png')])->assertRedirect();
    expect($article->fresh()->cover_focus_x)->toBe(50)->and($article->fresh()->cover_focus_y)->toBe(50);
    $this->patch(route('articles.cover-image.focus', [$workspace, $article]), ['x' => 5, 'y' => 10, 'cover_media_id' => $assetId])->assertSessionHasErrors('focus');
    expect($article->fresh()->cover_focus_x)->toBe(50)->and($article->fresh()->cover_focus_y)->toBe(50);
    $this->delete(route('articles.cover-image.destroy', [$workspace, $article]))->assertRedirect();
    expect($article->fresh()->cover_focus_x)->toBe(50)->and($article->fresh()->cover_focus_y)->toBe(50);
});

test('focal point updates enforce permission, image identity and percentage bounds', function () {
    Storage::fake('local');
    [$viewer, $workspace, $article] = coverImageFixture('viewer');
    $path = UploadedFile::fake()->image('cover.png')->store('article-cover-images', 'local');
    $article->forceFill(['cover_image_path' => $path])->save();
    $url = route('articles.cover-image.focus', [$workspace, $article]);
    $this->actingAs($viewer)->patchJson($url, ['x' => 20, 'y' => 30, 'cover_media_id' => null])->assertForbidden();
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $this->actingAs($editor)->patchJson($url, ['x' => -1, 'y' => 101, 'cover_media_id' => null])->assertUnprocessable()->assertJsonValidationErrors(['x', 'y']);
    $this->patchJson($url, ['x' => 0, 'y' => 100])->assertUnprocessable()->assertJsonValidationErrors('cover_media_id');
    $this->patch($url, ['x' => 0, 'y' => 100, 'cover_media_id' => null])->assertRedirect();
    expect($article->fresh()->cover_focus_x)->toBe(0)->and($article->fresh()->cover_focus_y)->toBe(100);
});
