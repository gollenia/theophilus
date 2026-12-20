<?php

use App\Models\Article;
use App\Models\MediaAsset;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->recipient = User::factory()->create();
    $this->workspace = Workspace::query()->create(['name' => 'Privat', 'slug' => 'privat', 'description' => 'Nur intern']);
    $this->workspace->members()->attach($this->owner, ['role' => 'owner']);
    $this->article = Article::query()->forceCreate(['workspace_id' => $this->workspace->id, 'title' => 'Geteiltes Dokument', 'created_by' => $this->owner->id]);
    $this->otherArticle = Article::query()->forceCreate(['workspace_id' => $this->workspace->id, 'title' => 'Geheim', 'created_by' => $this->owner->id]);
});

test('shares a document with a user and exposes only that document', function () {
    $this->actingAs($this->owner)->postJson(route('articles.shares.store', [$this->workspace, $this->article]), [
        'user_id' => $this->recipient->id, 'permission' => 'view',
    ])->assertOk();
    $this->actingAs($this->recipient)->get(route('workspaces.index'))->assertInertia(fn ($page) => $page
        ->has('sharedArticles', 1)->where('sharedArticles.0.id', $this->article->id));
    $this->get(route('articles.show', [$this->workspace, $this->article]))->assertOk()->assertInertia(fn ($page) => $page
        ->where('articles', [])->where('workspace.description', null)->where('canEditDocument', false));
    $this->get(route('articles.show', [$this->workspace, $this->otherArticle]))->assertForbidden();
    $this->patchJson(route('articles.update', [$this->workspace, $this->article]), ['title' => 'Neu'])->assertForbidden();
});

test('changes edit permission and revokes access', function () {
    $this->actingAs($this->owner)->postJson(route('articles.shares.store', [$this->workspace, $this->article]), [
        'user_id' => $this->recipient->id, 'permission' => 'edit',
    ])->assertOk();
    $share = $this->article->shares()->sole();
    $this->actingAs($this->recipient)->patchJson(route('articles.update', [$this->workspace, $this->article]), ['title' => 'Bearbeitet'])->assertOk();
    $this->actingAs($this->owner)->patchJson(route('articles.shares.update', [$this->workspace, $this->article, $share]), ['permission' => 'view'])->assertOk();
    $this->actingAs($this->recipient)->patchJson(route('articles.update', [$this->workspace, $this->article]), ['title' => 'Nicht erlaubt'])->assertForbidden();
    $this->actingAs($this->owner)->deleteJson(route('articles.shares.destroy', [$this->workspace, $this->article, $share]))->assertOk();
    $this->actingAs($this->recipient)->get(route('articles.show', [$this->workspace, $this->article]))->assertForbidden();
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->has('sharedArticles', 0));
});

test('only workspace editors may manage shares and input is validated', function () {
    $url = route('articles.shares.store', [$this->workspace, $this->article]);
    $this->actingAs($this->recipient)->postJson($url, ['user_id' => $this->recipient->id, 'permission' => 'edit'])->assertForbidden();
    $this->actingAs($this->owner)->postJson($url, ['user_id' => $this->owner->id, 'permission' => 'edit'])->assertUnprocessable();
    $this->postJson($url, ['user_id' => $this->recipient->id, 'permission' => 'admin'])->assertUnprocessable();
    $this->recipient->forceFill(['is_active' => false])->save();
    $this->postJson($url, ['user_id' => $this->recipient->id, 'permission' => 'view'])->assertUnprocessable();
});

test('a share cannot be managed through a different document', function () {
    $this->actingAs($this->owner)->postJson(route('articles.shares.store', [$this->workspace, $this->article]), [
        'user_id' => $this->recipient->id, 'permission' => 'view',
    ])->assertOk();
    $share = $this->article->shares()->sole();
    $this->deleteJson(route('articles.shares.destroy', [$this->workspace, $this->otherArticle, $share]))->assertNotFound();
    $this->assertModelExists($share);
});

test('shared editors cannot insert other workspace media but can use their own uploads', function () {
    $this->article->document()->create(['content' => [], 'content_version' => 1]);
    $other = MediaAsset::factory()->create(['workspace_id' => $this->workspace->id, 'article_id' => null, 'uploaded_by' => $this->owner->id]);
    $own = MediaAsset::factory()->create(['workspace_id' => $this->workspace->id, 'article_id' => null, 'uploaded_by' => $this->recipient->id]);
    $this->actingAs($this->owner)->postJson(route('articles.shares.store', [$this->workspace, $this->article]), ['user_id' => $this->recipient->id, 'permission' => 'edit'])->assertOk();
    $content = fn ($asset) => [['type' => 'img', 'asset_id' => $asset->id, 'children' => [['text' => '']]]];
    $url = route('articles.update', [$this->workspace, $this->article]);
    $this->actingAs($this->recipient)->patchJson($url, ['content' => $content($other), 'content_version' => 1])->assertUnprocessable();
    $this->patchJson($url, ['content' => $content($own), 'content_version' => 1])->assertOk();
});

test('recipients can remove their own share without deleting the original', function () {
    $this->actingAs($this->owner)->postJson(route('articles.shares.store', [$this->workspace, $this->article]), ['user_id' => $this->recipient->id, 'permission' => 'view'])->assertOk();
    $share = $this->article->shares()->sole();
    $this->actingAs(User::factory()->create())->delete(route('shared-articles.leave', $this->article))->assertNotFound();
    $this->assertModelExists($share);
    $this->actingAs($this->recipient)->delete(route('shared-articles.leave', $this->article))->assertRedirect(route('workspaces.index'));
    $this->assertModelMissing($share);
    $this->assertModelExists($this->article);
});

test('adopting a shared document copies its content and attachments into an owned workspace', function () {
    Storage::fake('local');
    $target = Workspace::factory()->create(['name' => 'Ziel', 'slug' => 'ziel']);
    $target->members()->attach($this->recipient, ['role' => 'owner']);
    $asset = MediaAsset::factory()->create(['workspace_id' => $this->workspace->id, 'article_id' => null, 'path' => 'media/test.png']);
    $file = WorkspaceFile::factory()->create(['workspace_id' => $this->workspace->id, 'path' => 'files/test.pdf']);
    $audio = WorkspaceFile::factory()->create(['workspace_id' => $this->workspace->id, 'path' => 'files/test.mp3']);
    Storage::disk('local')->put($asset->path, 'image');
    Storage::disk('local')->put($file->path, 'file');
    Storage::disk('local')->put($audio->path, 'audio');
    $parentNode = $this->article->navigationNode()->forceCreate(['workspace_id' => $this->workspace->id, 'parent_id' => null, 'position' => 0]);
    $this->otherArticle->navigationNode()->forceCreate(['workspace_id' => $this->workspace->id, 'parent_id' => $parentNode->id, 'position' => 0]);
    $this->article->forceFill(['cover_media_id' => $asset->id])->save();
    $this->article->document()->create(['content' => [
        ['type' => 'img', 'asset_id' => $asset->id, 'children' => [['text' => '']]],
        ['type' => 'file', 'file_id' => $file->id, 'children' => [['text' => '']]],
        ['type' => 'audio', 'file_id' => $audio->id, 'children' => [['text' => '']]],
    ], 'content_version' => 3]);
    $this->actingAs($this->owner)->postJson(route('articles.shares.store', [$this->workspace, $this->article]), ['user_id' => $this->recipient->id, 'permission' => 'view'])->assertOk();
    $share = $this->article->shares()->sole();
    $this->actingAs($this->recipient)->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->has('sharedArticles', 1)->where('ownedWorkspaces', fn ($workspaces) => collect($workspaces)->contains('id', $target->id)));
    $response = $this->post(route('shared-articles.adopt', $this->article), ['target_workspace_id' => $target->id]);
    $copy = $target->articles()->sole();
    $response->assertRedirect(route('articles.show', [$target, $copy]));
    $this->assertModelMissing($share);
    $this->assertModelExists($this->article);
    expect($copy->navigationNode->parent_id)->toBeNull()
        ->and($copy->document->content_version)->toBe(1)
        ->and($copy->document->content[0]['asset_id'])->not->toBe($asset->id)
        ->and($copy->document->content[1]['file_id'])->not->toBe($file->id)
        ->and($copy->document->content[2]['file_id'])->not->toBe($audio->id)
        ->and($copy->cover_media_id)->toBe($copy->document->content[0]['asset_id']);
    $copiedAsset = MediaAsset::findOrFail($copy->cover_media_id);
    $copiedFile = WorkspaceFile::findOrFail($copy->document->content[1]['file_id']);
    $copiedAudio = WorkspaceFile::findOrFail($copy->document->content[2]['file_id']);
    expect($copiedAsset->workspace_id)->toBe($target->id)->and($copiedFile->workspace_id)->toBe($target->id);
    Storage::disk('local')->assertExists($copiedAsset->path)->assertExists($copiedFile->path);
    expect($copiedAudio->workspace_id)->toBe($target->id);
    Storage::disk('local')->assertExists($copiedAudio->path);
});

test('adoption requires a current share and an owned target workspace', function () {
    $target = Workspace::factory()->create(['name' => 'Ziel', 'slug' => 'ziel']);
    $target->members()->attach($this->recipient, ['role' => 'editor']);
    $this->actingAs($this->owner)->postJson(route('articles.shares.store', [$this->workspace, $this->article]), ['user_id' => $this->recipient->id, 'permission' => 'view'])->assertOk();
    $share = $this->article->shares()->sole();
    $this->actingAs($this->recipient)->post(route('shared-articles.adopt', $this->article), ['target_workspace_id' => $target->id])->assertNotFound();
    $this->assertModelExists($share);
    $target->members()->updateExistingPivot($this->recipient, ['role' => 'owner']);
    $share->delete();
    $this->post(route('shared-articles.adopt', $this->article), ['target_workspace_id' => $target->id])->assertNotFound();
    expect($target->articles()->count())->toBe(0);
});

test('a failed attachment copy keeps the share and leaves no partial document', function () {
    Storage::fake('local');
    $target = Workspace::factory()->create(['name' => 'Ziel', 'slug' => 'ziel']);
    $target->members()->attach($this->recipient, ['role' => 'owner']);
    $asset = MediaAsset::factory()->create(['workspace_id' => $this->workspace->id, 'article_id' => null, 'path' => 'missing.png']);
    $this->article->document()->create(['content' => [['type' => 'img', 'asset_id' => $asset->id, 'children' => [['text' => '']]]], 'content_version' => 1]);
    $this->actingAs($this->owner)->postJson(route('articles.shares.store', [$this->workspace, $this->article]), ['user_id' => $this->recipient->id, 'permission' => 'view'])->assertOk();
    $share = $this->article->shares()->sole();
    $this->actingAs($this->recipient)->post(route('shared-articles.adopt', $this->article), ['target_workspace_id' => $target->id])->assertSessionHasErrors('adopt');
    $this->assertModelExists($share);
    expect($target->articles()->count())->toBe(0);
});
