<?php

use App\Jobs\ProcessAudioTranscription;
use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use App\Services\OpenAiTranscription;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

beforeEach(function (): void {
    $this->workspace = Workspace::factory()->create(['name' => 'Audio', 'slug' => 'transcription']);
    $this->owner = User::factory()->create();
    $this->owner->forceFill(['openai_api_key' => 'sk-test-key'])->save();
    $this->stranger = User::factory()->create();
    $this->viewer = User::factory()->create();
    $this->workspace->members()->attach($this->owner, ['role' => 'owner']);
    $this->workspace->members()->attach($this->viewer, ['role' => 'viewer']);
    $this->article = Article::factory()->for($this->workspace)->create(['title' => 'Sitzung']);
    $this->file = WorkspaceFile::factory()->create(['workspace_id' => $this->workspace->id, 'original_name' => 'sitzung.mp3']);
    $this->article->document()->create(['content' => [['type' => 'audio', 'id' => 'audio-1', 'file_id' => $this->file->id, 'children' => [['text' => '']]]], 'content_version' => 1]);
    $this->route = route('articles.files.transcription.store', [$this->workspace, $this->article, $this->file]);
});

test('only editors can start an existing audio block and duplicate requests do not create duplicate jobs', function (): void {
    Queue::fake();
    $this->actingAs($this->stranger)->postJson($this->route, ['block_id' => 'audio-1'])->assertForbidden();
    $this->actingAs($this->viewer)->postJson($this->route, ['block_id' => 'audio-1'])->assertForbidden();
    $this->actingAs($this->owner)->postJson($this->route, ['block_id' => 'unknown'])->assertNotFound();
    $this->postJson($this->route, ['block_id' => 'audio-1'])->assertOk()->assertJsonPath('status', 'queued');
    $this->postJson($this->route, ['block_id' => 'audio-1'])->assertOk()->assertJsonPath('status', 'queued');
    Queue::assertPushed(ProcessAudioTranscription::class, 1);
    $this->actingAs($this->viewer)->getJson($this->route.'?block_id=audio-1')->assertOk()->assertJsonPath('status', 'queued');
    $this->actingAs($this->stranger)->getJson($this->route.'?block_id=audio-1')->assertForbidden();
});

test('a missing key gives an actionable error without dispatching', function (): void {
    Queue::fake();
    $this->owner->forceFill(['openai_api_key' => null])->save();
    $this->actingAs($this->owner)->postJson($this->route, ['block_id' => 'audio-1'])->assertStatus(503);
    Queue::assertNothingPushed();
});

test('removing the audio block also removes its saved transcription', function (): void {
    Queue::fake();
    $this->actingAs($this->owner)->postJson($this->route, ['block_id' => 'audio-1'])->assertOk();
    $this->patchJson(route('articles.update', [$this->workspace, $this->article]), [
        'content' => [['type' => 'p', 'children' => [['text' => '']]]], 'content_version' => 1,
    ])->assertOk();
    expect(DB::table('audio_transcriptions')->count())->toBe(0);
});

test('long audio files can exceed the normal file upload limit', function (): void {
    Storage::fake('local');
    $this->actingAs($this->owner)->postJson(route('files.store', $this->workspace), [
        'file' => UploadedFile::fake()->create('long.mp3', 51201, 'audio/mpeg'),
    ])->assertCreated();
});

test('a job sends the audio with german language to openai and stores the result', function (): void {
    Storage::fake('local');
    Storage::disk('local')->put('audio/test.mp3', 'sample audio');
    $this->file->update(['path' => 'audio/test.mp3']);
    Http::fake(['api.openai.com/*' => Http::response(['text' => 'Das ist ein Test.'])]);
    $id = DB::table('audio_transcriptions')->insertGetId(['article_id' => $this->article->id, 'workspace_file_id' => $this->file->id, 'block_id' => 'audio-1', 'provider' => 'openai', 'requested_by' => $this->owner->id, 'status' => 'queued', 'created_at' => now(), 'updated_at' => now()]);
    (new ProcessAudioTranscription($id, $this->file->id))->handle(app(OpenAiTranscription::class));
    expect(DB::table('audio_transcriptions')->where('id', $id)->value('transcript'))->toBe('Das ist ein Test.');
    expect(DB::table('audio_transcriptions')->where('id', $id)->value('status'))->toBe('completed');
    Http::assertSent(fn ($request): bool => $request->url() === 'https://api.openai.com/v1/audio/transcriptions'
        && $request->hasHeader('Authorization', 'Bearer sk-test-key')
        && $request->hasFile('languages[]', 'de')
        && $request->hasFile('file', filename: 'sitzung.mp3')
        && collect($request->data())->contains(fn (array $part): bool => $part['name'] === 'model' && $part['contents'] === 'gpt-transcribe'));
    $this->actingAs($this->viewer)->getJson($this->route.'?block_id=audio-1')->assertOk()->assertJsonPath('transcript', 'Das ist ein Test.');
});

test('failed jobs can be retried without exposing provider errors', function (): void {
    Queue::fake();
    $this->actingAs($this->owner)->postJson($this->route, ['block_id' => 'audio-1'])->assertOk();
    $row = DB::table('audio_transcriptions')->first();
    (new ProcessAudioTranscription($row->id, $this->file->id))->failed(new RuntimeException('secret provider error'));
    $this->getJson($this->route.'?block_id=audio-1')->assertJsonPath('status', 'failed')->assertJsonMissing(['error' => 'secret provider error']);
    $this->postJson($this->route, ['block_id' => 'audio-1'])->assertJsonPath('status', 'queued');
    Queue::assertPushed(ProcessAudioTranscription::class, 2);
});
