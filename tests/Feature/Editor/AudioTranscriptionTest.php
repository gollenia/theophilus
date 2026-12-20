<?php

use App\Jobs\ProcessAudioTranscription;
use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use App\Services\AudioTranscriptionProvider;
use App\Services\OpenAiTranscription;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Laravel\Ai\Transcription;
use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;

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

test('remote audio is staged locally and temporary files are removed even on failure', function (bool $fails): void {
    Storage::fake('local');
    Storage::fake('remote');
    config(['filesystems.content_disk' => 'remote']);
    Storage::disk('remote')->put('audio/test.mp3', 'sample audio');
    $this->file->update(['path' => 'audio/test.mp3']);
    $id = DB::table('audio_transcriptions')->insertGetId(['article_id' => $this->article->id, 'workspace_file_id' => $this->file->id, 'block_id' => 'audio-1', 'provider' => 'openai', 'requested_by' => $this->owner->id, 'status' => 'queued', 'created_at' => now(), 'updated_at' => now()]);
    $provider = new class($fails) implements AudioTranscriptionProvider
    {
        public function __construct(private bool $fails) {}

        public function transcribe(string $path, string $filename, string $apiKey): string
        {
            expect(file_get_contents($path))->toBe('sample audio');
            if ($this->fails) {
                throw new RuntimeException('provider failed');
            }

            return 'transcript';
        }
    };
    $run = fn () => (new ProcessAudioTranscription($id, $this->file->id))->handle($provider);
    if ($fails) {
        expect($run)->toThrow(RuntimeException::class);
    } else {
        $run();
        expect(DB::table('audio_transcriptions')->where('id', $id)->value('transcript'))->toBe('transcript');
    }
    Storage::disk('local')->assertDirectoryEmpty('transcription-temp');
    Storage::disk('remote')->assertExists('audio/test.mp3');
})->with([false, true]);

test('failed jobs can be retried without exposing provider errors', function (): void {
    Queue::fake();
    $this->actingAs($this->owner)->postJson($this->route, ['block_id' => 'audio-1'])->assertOk();
    $row = DB::table('audio_transcriptions')->first();
    (new ProcessAudioTranscription($row->id, $this->file->id))->failed(new RuntimeException('secret provider error'));
    $this->getJson($this->route.'?block_id=audio-1')->assertJsonPath('status', 'failed')->assertJsonMissing(['error' => 'secret provider error']);
    $this->postJson($this->route, ['block_id' => 'audio-1'])->assertJsonPath('status', 'queued');
    Queue::assertPushed(ProcessAudioTranscription::class, 2);
});

test('uses the configured transcription model, timeout and personal key for each request', function (): void {
    Storage::fake('local');
    Storage::disk('local')->put('audio/test.mp3', 'sample audio');
    config(['services.openai.transcription_model' => 'gpt-transcribe-custom']);
    Http::preventStrayRequests();
    Http::fake(['api.openai.com/v1/audio/transcriptions' => Http::response(['text' => ' Text '])]);
    $service = app(OpenAiTranscription::class);

    expect($service->transcribe(Storage::path('audio/test.mp3'), 'original.mp3', 'sk-first'))->toBe('Text');
    expect($service->transcribe(Storage::path('audio/test.mp3'), 'original.mp3', 'sk-second'))->toBe('Text');

    Http::assertSentCount(2);
    foreach (['sk-first', 'sk-second'] as $key) {
        Http::assertSent(fn ($request): bool => $request->hasHeader('Authorization', 'Bearer '.$key)
            && $request->hasFile('languages[]', 'de') && $request->hasFile('file', filename: 'original.mp3')
            && collect($request->data())->contains(fn (array $part): bool => $part['name'] === 'model' && $part['contents'] === 'gpt-transcribe-custom'));
    }
});

test('passes the configured timeout and language to the sdk', function (): void {
    Storage::fake('local');
    Storage::put('audio/test.mp3', 'sample audio');
    Transcription::fake(['Ergebnis']);

    expect(app(OpenAiTranscription::class)->transcribe(Storage::path('audio/test.mp3'), 'aufnahme.mp3', 'sk-test'))->toBe('Ergebnis');

    Transcription::assertGenerated(fn ($prompt): bool => $prompt->timeout === 300
        && $prompt->language === 'de' && $prompt->audio->name() === 'aufnahme.mp3');
});

test('rejects invalid provider responses instead of completing the job', function (array $response, int $status): void {
    Storage::fake('local');
    Storage::put('audio/test.mp3', 'sample audio');
    $this->file->update(['path' => 'audio/test.mp3']);
    Http::preventStrayRequests();
    Http::fake(['api.openai.com/v1/audio/transcriptions' => Http::response($response, $status)]);
    $id = DB::table('audio_transcriptions')->insertGetId(['article_id' => $this->article->id, 'workspace_file_id' => $this->file->id, 'block_id' => 'audio-1', 'provider' => 'openai', 'requested_by' => $this->owner->id, 'status' => 'queued', 'created_at' => now(), 'updated_at' => now()]);
    $job = new ProcessAudioTranscription($id, $this->file->id);

    try {
        $job->handle(app(OpenAiTranscription::class));
        $this->fail('Invalid provider responses must fail the job.');
    } catch (Exception $exception) {
        $job->failed($exception);
    }

    $this->assertDatabaseHas('audio_transcriptions', ['id' => $id, 'status' => 'failed', 'transcript' => null]);
    Http::assertSentCount(1);
})->with([
    'provider error' => [['error' => ['message' => 'Unauthorized']], 401],
    'missing text' => [[], 200],
    'null text' => [['text' => null], 200],
]);

test('long recordings are split, transcribed in order and cleaned up', function (): void {
    $finder = new ExecutableFinder;
    $ffmpeg = $finder->find('ffmpeg');
    if ($ffmpeg === null || $finder->find('ffprobe') === null) {
        $this->markTestSkipped('FFmpeg is required to test audio splitting.');
    }
    Storage::fake('local');
    Storage::makeDirectory('audio');
    $path = Storage::path('audio/long.mp3');
    $create = new Process([$ffmpeg, '-nostdin', '-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=8000:cl=mono', '-t', '601', '-c:a', 'libmp3lame', '-b:a', '16k', $path]);
    $create->setTimeout(60);
    $create->mustRun();
    Http::preventStrayRequests();
    Http::fake(['api.openai.com/v1/audio/transcriptions' => Http::sequence()->push(['text' => ' Erster Teil '])->push(['text' => ' Zweiter Teil '])]);
    $before = glob(storage_path('app/private/transcription-temp/*')) ?: [];

    $result = app(OpenAiTranscription::class)->transcribe($path, 'lang.mp3', 'sk-test');

    expect($result)->toBe("Erster Teil\n\nZweiter Teil");
    Http::assertSentCount(2);
    Http::assertSent(fn ($request): bool => $request->hasFile('file', filename: 'part-00000.mp3'));
    Http::assertSent(fn ($request): bool => $request->hasFile('file', filename: 'part-00001.mp3'));
    expect(glob(storage_path('app/private/transcription-temp/*')) ?: [])->toBe($before);
});
