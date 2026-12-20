<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

test('file blocks download from a document for its authorized viewers', function () {
    Storage::fake('local');
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'file-block']);
    $owner = User::factory()->create();
    $guest = User::factory()->create();
    $stranger = User::factory()->create();
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Geteilt']);
    $article->document()->create(['content' => [], 'content_version' => 1]);
    $path = UploadedFile::fake()->createWithContent('karte.txt', 'Inhalt')->store('workspace-files', 'local');
    $file = WorkspaceFile::factory()->create(['workspace_id' => $workspace->id, 'path' => $path, 'original_name' => 'karte.txt']);
    $other = WorkspaceFile::factory()->create(['workspace_id' => $workspace->id, 'path' => $path]);
    $block = ['type' => 'file', 'file_id' => $file->id, 'name' => $file->original_name, 'size' => 6, 'children' => [['text' => '']]];
    $content = [['type' => 'column', 'children' => [$block]]];
    $this->actingAs($owner)->patchJson(route('articles.update', [$workspace, $article]), ['content' => $content, 'content_version' => 1])->assertOk();
    expect($article->document->fresh()->content)->toBe($content);
    $article->shares()->forceCreate(['invited_by' => $owner->id, 'recipient_user_id' => $guest->id, 'recipient_email' => $guest->email, 'permission' => 'view', 'token_hash' => hash('sha256', 'file-guest'), 'accepted_at' => now()]);
    $this->actingAs($guest)->get(route('articles.files.download', [$workspace, $article, $file]))->assertOk()->assertDownload('karte.txt');
    $this->get(route('articles.files.download', [$workspace, $article, $other]))->assertNotFound();
    $this->getJson(route('files.options', $workspace))->assertForbidden();
    $this->actingAs($stranger)->get(route('articles.files.download', [$workspace, $article, $file]))->assertForbidden();
});

test('referenced files including files in the trash cannot be deleted until unused', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'file-usage']);
    $owner = User::factory()->create();
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Anhang']);
    $file = WorkspaceFile::factory()->create(['workspace_id' => $workspace->id]);
    $article->document()->create(['content' => [['type' => 'file', 'file_id' => $file->id, 'children' => [['text' => '']]]]]);
    $this->actingAs($owner)->get(route('files.index', $workspace))->assertOk()->assertInertia(fn ($page) => $page->where('files.0.usages.0.title', 'Anhang'));
    $this->delete(route('files.destroy', [$workspace, $file]))->assertSessionHasErrors('file');
    $article->delete();
    $this->delete(route('files.destroy', [$workspace, $file]))->assertSessionHasErrors('file');
    $article->restore();
    $article->document->update(['content' => []]);
    $this->delete(route('files.destroy', [$workspace, $file]))->assertRedirect()->assertSessionHasNoErrors();
    $this->assertModelMissing($file);
});

test('document saves reject foreign, missing and unauthorized new file references', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'file-validation']);
    $foreign = Workspace::factory()->create(['name' => 'Other', 'slug' => 'file-foreign']);
    $owner = User::factory()->create();
    $guest = User::factory()->create();
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Validierung']);
    $article->document()->create(['content' => [], 'content_version' => 1]);
    $own = WorkspaceFile::factory()->create(['workspace_id' => $workspace->id]);
    $foreignFile = WorkspaceFile::factory()->create(['workspace_id' => $foreign->id]);
    $block = fn (int $id): array => [['type' => 'file', 'file_id' => $id, 'children' => [['text' => '']]]];
    $url = route('articles.update', [$workspace, $article]);
    $this->actingAs($owner)->patchJson($url, ['content' => $block($foreignFile->id), 'content_version' => 1])->assertUnprocessable();
    $this->patchJson($url, ['content' => $block(999999), 'content_version' => 1])->assertUnprocessable();
    $article->shares()->forceCreate(['invited_by' => $owner->id, 'recipient_user_id' => $guest->id, 'recipient_email' => $guest->email, 'permission' => 'edit', 'token_hash' => hash('sha256', 'file-editor'), 'accepted_at' => now()]);
    $this->actingAs($guest)->patchJson($url, ['content' => $block($own->id), 'content_version' => 1])->assertUnprocessable();
    $this->actingAs($owner)->patchJson($url, ['content' => $block($own->id), 'content_version' => 1])->assertOk();
    $this->actingAs($guest)->patchJson($url, ['content' => $block($own->id), 'content_version' => 2])->assertOk();
});

test('the file picker can list and upload workspace files as json', function () {
    Storage::fake('local');
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'file-picker']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $response = $this->actingAs($editor)->postJson(route('files.store', $workspace), ['file' => UploadedFile::fake()->createWithContent('infos.txt', 'Test')])->assertCreated()->assertJsonMissingPath('path');
    $this->getJson(route('files.options', $workspace))->assertOk()->assertJsonPath('files.0.id', $response->json('id'))->assertJsonPath('files.0.original_name', 'infos.txt')->assertJsonMissingPath('files.0.path');
});

test('audio blocks stream referenced files to authorized document viewers', function () {
    Storage::fake('local');
    $workspace = Workspace::factory()->create(['name' => 'Audio', 'slug' => 'audio-test']);
    $owner = User::factory()->create();
    $guest = User::factory()->create();
    $stranger = User::factory()->create();
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Audio']);
    $article->document()->create(['content' => [], 'content_version' => 1]);
    $path = UploadedFile::fake()->createWithContent('sound.mp3', 'audio')->store('workspace-files', 'local');
    $file = WorkspaceFile::factory()->create(['workspace_id' => $workspace->id, 'path' => $path, 'original_name' => 'sound.mp3', 'mime_type' => 'audio/mpeg']);
    $other = WorkspaceFile::factory()->create(['workspace_id' => $workspace->id, 'path' => $path, 'original_name' => 'other.mp3']);
    $content = [['type' => 'audio', 'file_id' => $file->id, 'children' => [['text' => '']]]];
    $this->actingAs($owner)->patchJson(route('articles.update', [$workspace, $article]), ['content' => $content, 'content_version' => 1])->assertOk();
    $article->shares()->forceCreate(['invited_by' => $owner->id, 'recipient_user_id' => $guest->id, 'recipient_email' => $guest->email, 'permission' => 'view', 'token_hash' => hash('sha256', 'audio-guest'), 'accepted_at' => now()]);
    $this->actingAs($guest)->get(route('articles.files.audio', [$workspace, $article, $file]))->assertOk()->assertHeader('Content-Type', 'audio/mpeg');
    $this->get(route('articles.files.audio', [$workspace, $article, $file]), ['Range' => 'bytes=1-3'])->assertStatus(206)->assertHeader('Content-Range', 'bytes 1-3/5');
    $this->get(route('articles.files.audio', [$workspace, $article, $other]))->assertNotFound();
    $this->actingAs($stranger)->get(route('articles.files.audio', [$workspace, $article, $file]))->assertForbidden();
    $this->actingAs($owner)->delete(route('files.destroy', [$workspace, $file]))->assertSessionHasErrors('file');
});
