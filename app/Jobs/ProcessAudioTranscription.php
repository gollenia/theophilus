<?php

namespace App\Jobs;

use App\Models\User;
use App\Models\WorkspaceFile;
use App\Services\AudioTranscriptionProvider;
use App\Services\LocalizationContext;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class ProcessAudioTranscription implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 7200;

    public function __construct(public int $transcriptionId, public int $fileId) {}

    public function handle(AudioTranscriptionProvider $transcription): void
    {
        $query = DB::table('audio_transcriptions')->where('id', $this->transcriptionId)->where('workspace_file_id', $this->fileId);
        if ($query->where('status', 'queued')->update(['status' => 'processing', 'updated_at' => now()]) === 0) {
            return;
        }
        $record = DB::table('audio_transcriptions')->where('id', $this->transcriptionId)->first();
        $requester = $record?->requested_by ? User::query()->whereKey($record->requested_by)->first() : null;
        if ($requester === null || blank($requester->openai_api_key)) {
            throw new RuntimeException('Der persönliche OpenAI-API-Schlüssel ist nicht mehr verfügbar.');
        }
        $file = WorkspaceFile::query()->findOrFail($this->fileId);
        if (config('filesystems.content_disk') === 'local') {
            $text = $transcription->transcribe(Storage::disk('local')->path($file->path), $file->original_name, $requester->openai_api_key);
        } else {
            $text = $this->transcribeRemoteFile($transcription, $file, $requester->openai_api_key);
        }
        DB::table('audio_transcriptions')->where('id', $this->transcriptionId)->where('workspace_file_id', $this->fileId)->update([
            'status' => 'completed', 'transcript' => $text, 'error' => null, 'updated_at' => now(),
        ]);
    }

    private function transcribeRemoteFile(AudioTranscriptionProvider $transcription, WorkspaceFile $file, string $apiKey): string
    {
        $content = Storage::disk(config('filesystems.content_disk'));
        $temporaryPath = 'transcription-temp/'.Str::uuid();
        $stream = $content->readStream($file->path);
        if (! is_resource($stream)) {
            throw new RuntimeException('Die Audiodatei konnte nicht gelesen werden.');
        }
        try {
            if (! Storage::disk('local')->put($temporaryPath, $stream)) {
                throw new RuntimeException('Die temporäre Audiodatei konnte nicht gespeichert werden.');
            }

            return $transcription->transcribe(Storage::disk('local')->path($temporaryPath), $file->original_name, $apiKey);
        } finally {
            fclose($stream);
            Storage::disk('local')->delete($temporaryPath);
        }
    }

    public function failed(?Throwable $exception): void
    {
        $query = DB::table('audio_transcriptions')->where('id', $this->transcriptionId)->where('workspace_file_id', $this->fileId);
        $userId = $query->value('requested_by');
        app(LocalizationContext::class)->runFor($userId ? User::find((int) $userId) : null, fn () => $query->update([
            'status' => 'failed', 'error' => __('messages.transcription'), 'updated_at' => now(),
        ]));
    }
}
