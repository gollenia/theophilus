<?php

use App\Models\Article;
use App\Models\ArticlePublicShare;
use App\Models\MediaAsset;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

function publicShareFixture(): array
{
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'share-workspace']);
    $owner = User::factory()->create();
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Geteilte Seite', 'created_by' => $owner->id, 'updated_by' => $owner->id]);
    $article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Öffentlicher Inhalt']]]]]);

    return [$workspace, $owner, $article];
}

test('workspace editors can create and revoke a public read only link', function () {
    [$workspace, $owner, $article] = publicShareFixture();
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $url = route('articles.public-share.store', [$workspace, $article]);
    $this->actingAs($viewer)->postJson($url)->assertForbidden();
    $result = $this->actingAs($owner)->postJson($url)->assertOk()->assertJsonPath('share.hasPassword', false);
    $link = $result->json('share.url');
    $share = ArticlePublicShare::query()->firstOrFail();
    expect($share->getRawOriginal('token'))->not->toBe($share->token);
    auth()->logout();
    $this->get($link)->assertOk()->assertHeader('Referrer-Policy', 'no-referrer')->assertInertia(fn (Assert $page) => $page->component('shared-pages/show')->where('article.title', 'Geteilte Seite')->where('content.0.children.0.text', 'Öffentlicher Inhalt'));
    $this->actingAs($owner)->deleteJson(route('articles.public-share.destroy', [$workspace, $article]))->assertOk();
    auth()->logout();
    $this->get($link)->assertNotFound();
});

test('password protects content and changing it invalidates an unlocked session', function () {
    [$workspace, $owner, $article] = publicShareFixture();
    $store = route('articles.public-share.store', [$workspace, $article]);
    $result = $this->actingAs($owner)->postJson($store, ['password' => 'geheim'])->assertOk()->assertJsonPath('share.hasPassword', true);
    $link = $result->json('share.url');
    expect(Hash::check(hash('sha256', 'geheim'), ArticlePublicShare::query()->firstOrFail()->password_hash))->toBeTrue();
    auth()->logout();
    $this->get($link)->assertOk()->assertInertia(fn (Assert $page) => $page->component('shared-pages/unlock')->missing('content'));
    $this->post($link, ['password' => 'falsch'])->assertSessionHasErrors('password');
    $this->post($link, ['password' => 'geheim'])->assertRedirect($link);
    $this->get($link)->assertInertia(fn (Assert $page) => $page->component('shared-pages/show'));
    $this->actingAs($owner)->postJson($store, ['password' => 'neu'])->assertOk();
    auth()->logout();
    $this->get($link)->assertInertia(fn (Assert $page) => $page->component('shared-pages/unlock'));
});

test('a public link only serves images referenced in its own document and requires its password', function () {
    Storage::fake('local');
    [$workspace, $owner, $article] = publicShareFixture();
    $image = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => $article->id, 'uploaded_by' => $owner->id, 'path' => 'images/a.png', 'mime_type' => 'image/png']);
    $other = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => $article->id, 'uploaded_by' => $owner->id, 'path' => 'images/b.png', 'mime_type' => 'image/png']);
    Storage::disk('local')->put('images/a.png', 'image');
    Storage::disk('local')->put('images/b.png', 'other');
    $article->document->update(['content' => [['type' => 'img', 'asset_id' => $image->id, 'children' => [['text' => '']]]]]);
    $link = $this->actingAs($owner)->postJson(route('articles.public-share.store', [$workspace, $article]), ['password' => 'geheim'])->json('share.url');
    $token = basename($link);
    auth()->logout();
    $imageUrl = route('shared-pages.image', [$token, $image]);
    $this->get($imageUrl)->assertForbidden();
    $this->post($link, ['password' => 'geheim'])->assertRedirect();
    $this->get($imageUrl)->assertOk();
    $this->get(route('shared-pages.image', [$token, $other]))->assertNotFound();
    $this->actingAs($owner)->deleteJson(route('articles.public-share.destroy', [$workspace, $article]));
    auth()->logout();
    $this->get($imageUrl)->assertNotFound();
});

test('linked files are available only while the link is unlocked and only when referenced', function () {
    Storage::fake('local');
    [$workspace, $owner, $article] = publicShareFixture();
    $file = WorkspaceFile::factory()->create(['workspace_id' => $workspace->id, 'uploaded_by' => $owner->id, 'path' => 'files/a.pdf']);
    $other = WorkspaceFile::factory()->create(['workspace_id' => $workspace->id, 'uploaded_by' => $owner->id, 'path' => 'files/b.pdf']);
    Storage::disk('local')->put('files/a.pdf', 'file');
    Storage::disk('local')->put('files/b.pdf', 'other');
    $article->document->update(['content' => [['type' => 'file', 'file_id' => $file->id, 'children' => [['text' => '']]]]]);
    $link = $this->actingAs($owner)->postJson(route('articles.public-share.store', [$workspace, $article]), ['password' => '0'])->json('share.url');
    $token = basename($link);
    auth()->logout();
    $fileUrl = route('shared-pages.file', [$token, $file]);
    $this->get($fileUrl)->assertForbidden();
    $this->post($link, ['password' => '0'])->assertRedirect();
    $this->get($fileUrl)->assertOk()->assertDownload('Dokument.pdf');
    $this->get(route('shared-pages.file', [$token, $other]))->assertNotFound();
    $this->actingAs($owner)->deleteJson(route('articles.public-share.destroy', [$workspace, $article]));
    auth()->logout();
    $this->get($fileUrl)->assertNotFound();
});

test('an empty document can be shared without a saved document body', function () {
    [$workspace, $owner, $article] = publicShareFixture();
    $article->document()->delete();
    $link = $this->actingAs($owner)->postJson(route('articles.public-share.store', [$workspace, $article]))->json('share.url');
    auth()->logout();

    $this->get($link)->assertOk()->assertInertia(fn (Assert $page) => $page->component('shared-pages/show')->where('content', []));
});

test('shared pages include only their visible block notes after the password is entered', function () {
    [$workspace, $owner, $article] = publicShareFixture();
    $article->document()->update(['content' => [['id' => 'block-1', 'type' => 'p', 'children' => [['text' => 'Text']]]]]);
    $note = $article->comments()->forceCreate(['workspace_id' => $workspace->id, 'author_id' => $owner->id, 'block_id' => 'block-1', 'body' => 'Eine Randnotiz', 'annotation_color' => 'blue']);
    $article->comments()->forceCreate(['workspace_id' => $workspace->id, 'author_id' => $owner->id, 'block_id' => 'block-1', 'body' => 'Privater Kommentar', 'annotation_color' => null]);
    $article->comments()->forceCreate(['workspace_id' => $workspace->id, 'author_id' => $owner->id, 'block_id' => 'deleted', 'body' => 'Verwaiste Notiz', 'annotation_color' => 'red']);
    $other = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Andere Seite', 'created_by' => $owner->id, 'updated_by' => $owner->id]);
    $other->comments()->forceCreate(['workspace_id' => $workspace->id, 'author_id' => $owner->id, 'block_id' => 'block-1', 'body' => 'Andere Seite', 'annotation_color' => 'red']);
    $link = $this->actingAs($owner)->postJson(route('articles.public-share.store', [$workspace, $article]), ['password' => 'geheim'])->json('share.url');
    auth()->logout();

    $this->get($link)->assertInertia(fn (Assert $page) => $page->component('shared-pages/unlock')->missing('annotations'));
    $this->post($link, ['password' => 'geheim'])->assertRedirect();
    $this->get($link)->assertInertia(fn (Assert $page) => $page->component('shared-pages/show')
        ->has('annotations', 1)->where('annotations.0.id', $note->id)->where('annotations.0.block_id', 'block-1')
        ->where('annotations.0.body', 'Eine Randnotiz')->where('annotations.0.annotation_color', 'blue')
        ->missing('annotations.0.author_id'));
});
