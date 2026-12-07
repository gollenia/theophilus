<?php

use App\Models\Article;
use App\Models\MediaAsset;
use App\Models\User;
use App\Models\Workspace;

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
