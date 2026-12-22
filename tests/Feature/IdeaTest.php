<?php

use App\Models\Article;
use App\Models\Idea;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    config(['filesystems.content_disk' => 'local']);
    Storage::fake('local');
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
    $this->idea = Idea::factory()->create(['user_id' => $this->user->id]);
});

test('ideas work without a workspace, preserve formatting and search private text', function () {
    $this->user->workspaces()->detach();
    $this->get(route('ideas.page'))->assertOk()->assertInertia(fn (AssertableInertia $page) => $page->component('ideas/index')->has('workspaces', 0));
    $id = $this->postJson(route('ideas.store'))->assertCreated()->json('id');
    $this->getJson(route('ideas.index'))->assertJsonCount(1, 'data');
    $content = [['type' => 'p', 'children' => [['text' => '']]], ['type' => 'h2', 'children' => [['text' => 'Meine ', 'bold' => true], ['text' => 'Idee']]], ['type' => 'p', 'listStyleType' => 'todo', 'indent' => 1, 'checked' => true, 'children' => [['text' => 'Mitbringsel']]]];
    $this->patchJson(route('ideas.update', $id), compact('content') + ['version' => 1])->assertOk()->assertJsonPath('title', 'Meine Idee')->assertJsonPath('version', 2);
    $this->getJson(route('ideas.show', $id))->assertJsonPath('content', $content);
    Idea::factory()->create(['plain_text' => 'Mitbringsel']);
    $this->getJson(route('ideas.index', ['q' => 'mitbringsel']))->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $id)->assertJsonMissingPath('data.0.content');
    $this->patchJson(route('ideas.update', $id), compact('content') + ['version' => 1])->assertConflict();
    $this->deleteJson(route('ideas.destroy', $id), ['version' => 1])->assertConflict();
    $this->deleteJson(route('ideas.destroy', $id), ['version' => 2])->assertNoContent();
});

test('every idea endpoint checks ownership even for shared workspace members', function () {
    $other = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Lesen', 'slug' => 'lesen']);
    $workspace->members()->attach([$other->id, $this->user->id], ['role' => 'editor']);
    $id = $this->postJson(route('ideas.audio.store', $this->idea), ['file' => UploadedFile::fake()->create('test.mp3', 20, 'audio/mpeg')])->assertCreated()->json('id');
    $this->actingAs($other);
    $this->getJson(route('ideas.index'))->assertJsonCount(0, 'data');
    $this->getJson(route('ideas.show', $this->idea))->assertNotFound();
    $this->patchJson(route('ideas.update', $this->idea))->assertNotFound();
    $this->postJson(route('ideas.convert', $this->idea))->assertNotFound();
    $this->postJson(route('ideas.audio.store', $this->idea))->assertNotFound();
    $this->getJson(route('ideas.audio.show', [$this->idea, $id]))->assertNotFound();
    $this->deleteJson(route('ideas.destroy', $this->idea))->assertNotFound();
});

test('unavailable blocks, unsafe links and unrelated audio cannot be embedded', function () {
    $this->postJson(route('ideas.audio.store', $this->idea), ['file' => UploadedFile::fake()->create('test.mp3', 20, 'text/html')])->assertUnprocessable();
    $other = Idea::factory()->create(['user_id' => $this->user->id]);
    $id = $this->postJson(route('ideas.audio.store', $other), ['file' => UploadedFile::fake()->create('test.mp3', 20, 'audio/mpeg')])->assertCreated()->json('id');
    $this->getJson(route('ideas.audio.show', [$this->idea, $id]))->assertNotFound();
    foreach ([['type' => 'project_block'], ['type' => 'idea_audio', 'file_id' => $id], ['type' => 'p', 'children' => [['type' => 'a', 'url' => 'javascript:alert(1)', 'children' => [['text' => 'x']]]]]] as $node) {
        $this->patchJson(route('ideas.update', $this->idea), ['version' => 1, 'content' => [$node]])->assertUnprocessable();
    }
});

test('conversion atomically transfers private sound to an editable page under the chosen parent', function () {
    $workspace = Workspace::query()->create(['name' => 'Lesen', 'slug' => 'lesen']);
    $workspace->members()->attach($this->user, ['role' => 'viewer']);
    $id = $this->postJson(route('ideas.audio.store', $this->idea), ['file' => UploadedFile::fake()->create('test.webm', 20, 'audio/webm')])->assertCreated()->json('id');
    $this->getJson(route('ideas.audio.show', [$this->idea, $id]))->assertOk();
    $this->patchJson(route('ideas.update', $this->idea), ['version' => 1, 'content' => [['type' => 'idea_audio', 'file_id' => $id]]])->assertOk()->assertJsonPath('has_audio', true);
    $data = ['workspace_id' => $workspace->id, 'title' => 'Aufnahme', 'version' => 2];
    $url = route('ideas.convert', $this->idea);
    $this->postJson($url, $data)->assertForbidden();
    $this->getJson(route('ideas.parents', $workspace))->assertForbidden();
    $workspace->members()->updateExistingPivot($this->user, ['role' => 'editor']);
    $this->postJson($url, $data + ['parent_id' => 999])->assertNotFound();
    $this->postJson($url, ['version' => 1] + $data)->assertConflict();
    $this->assertModelExists($this->idea);
    $this->post(route('articles.store', $workspace), ['title' => 'Oben'])->assertRedirect();
    $parent = $this->getJson(route('ideas.parents', $workspace))->assertOk()->assertJsonPath('0.title', 'Oben')->json('0.id');
    $this->postJson($url, $data + ['parent_id' => $parent])->assertCreated();
    $this->assertModelMissing($this->idea);
    $file = WorkspaceFile::query()->sole();
    Storage::disk('local')->assertExists($file->path);
    $article = Article::query()->where('title', 'Aufnahme')->sole();
    expect($article->document->content[0])->toMatchArray(['type' => 'audio', 'file_id' => $file->id, 'name' => 'test.webm']);
    $this->assertDatabaseHas('navigation_nodes', ['parent_id' => $parent, 'navigable_id' => $article->id]);
    $this->assertDatabaseCount('idea_audios', 0);
});

test('missing audio rolls back a conversion even after transferring another file', function () {
    $workspace = Workspace::query()->create(['name' => 'Lesen', 'slug' => 'lesen']);
    $workspace->members()->attach($this->user, ['role' => 'editor']);
    $blocks = [];
    foreach (['eins', 'zwei'] as $name) {
        $id = $this->postJson(route('ideas.audio.store', $this->idea), ['file' => UploadedFile::fake()->create($name.'.mp3', 10, 'audio/mpeg')])->assertCreated()->json('id');
        $blocks[] = ['type' => 'idea_audio', 'file_id' => $id];
    }
    $this->patchJson(route('ideas.update', $this->idea), ['version' => 1, 'content' => $blocks])->assertOk();
    $files = $this->idea->audios()->orderBy('id')->get();
    Storage::disk('local')->delete($files[1]->path);
    $this->postJson(route('ideas.convert', $this->idea), ['version' => 2, 'workspace_id' => $workspace->id, 'title' => 'Test'])->assertUnprocessable();
    $this->assertModelExists($this->idea);
    Storage::disk('local')->assertExists($files[0]->path);
    $this->assertDatabaseCount('workspace_files', 0);
    $this->assertDatabaseCount('idea_audios', 2);
    expect($workspace->articles()->count())->toBe(0);
});

test('audio idea titles and version conflicts use the owner language', function (string $language, string $title, string $conflict) {
    $this->user->update(['locale' => $language]);
    $this->idea->forceFill(['created_at' => '2026-03-15 12:00:00'])->save();
    $id = $this->postJson(route('ideas.audio.store', $this->idea), ['file' => UploadedFile::fake()->create('test.webm', 20, 'audio/webm')])->assertCreated()->json('id');
    $payload = ['version' => 1, 'content' => [['type' => 'idea_audio', 'file_id' => $id]]];
    $this->patchJson(route('ideas.update', $this->idea), $payload)->assertOk()->assertJsonPath('title', $title);
    $this->patchJson(route('ideas.update', $this->idea), $payload)->assertConflict()->assertJsonPath('message', $conflict);
})->with([
    ['de', 'Sprachaufnahme · 15. März', 'Die Idee wurde inzwischen geändert. Bitte neu laden.'],
    ['en', 'Voice recording · March 15', 'The idea has changed. Please reload it.'],
]);
