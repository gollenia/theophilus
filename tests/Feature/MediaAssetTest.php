<?php

use App\Models\Article;
use App\Models\MediaAsset;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

test('uploads an image for an editor and serves it to a viewer when referenced', function () {
    Storage::fake('local');
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Bild']);
    $article->document()->create(['content' => []]);

    $response = $this->actingAs($editor)->postJson(route('articles.media.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('bild.png')])->assertCreated();
    $asset = MediaAsset::query()->findOrFail($response->json('id'));
    Storage::disk('local')->assertExists($asset->path);
    $article->document->update(['content' => [['type' => 'img', 'asset_id' => $asset->id, 'children' => [['text' => '']]]]]);

    $this->actingAs($viewer)->get(route('articles.media.show', [$workspace, $article, $asset]))->assertOk();
    $this->postJson(route('articles.media.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('bild.png')])->assertForbidden();
});

test('workspace members can view library images and non-image uploads are rejected', function () {
    Storage::fake('local');
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Notiz']);
    $article->document()->create(['content' => []]);
    $path = UploadedFile::fake()->image('available.png')->store('media-assets', 'local');
    $asset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => $article->id, 'uploaded_by' => $editor->id, 'path' => $path]);

    $this->actingAs($viewer)->get(route('articles.media.show', [$workspace, $article, $asset]))->assertOk();
    $this->actingAs($editor)->postJson(route('articles.media.store', [$workspace, $article]), ['image' => UploadedFile::fake()->create('datei.txt', 1, 'text/plain')])->assertUnprocessable();
});

test('a shared article grants access only to the media referenced in it', function () {
    Storage::fake('local');
    $owner = User::factory()->create();
    $guest = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Geteilt']);
    $path = UploadedFile::fake()->image('shared.png')->store('media-assets', 'local');
    $asset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null, 'uploaded_by' => $owner->id, 'path' => $path]);
    $other = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null, 'uploaded_by' => $owner->id, 'path' => $path]);
    $article->document()->create(['content' => [['type' => 'img', 'asset_id' => $asset->id, 'children' => [['text' => '']]]]]);
    $article->shares()->forceCreate(['invited_by' => $owner->id, 'recipient_user_id' => $guest->id, 'recipient_email' => $guest->email, 'permission' => 'view', 'token_hash' => hash('sha256', 'test'), 'accepted_at' => now()]);

    $this->actingAs($guest)->get(route('articles.media.show', [$workspace, $article, $asset]))->assertOk();
    $this->get(route('articles.media.show', [$workspace, $article, $other]))->assertNotFound();
    $this->get(route('media.index', $workspace))->assertForbidden();
    $this->get(route('media.preview', [$workspace, $asset]))->assertForbidden();
});
