<?php

namespace App\Jobs;

use App\Models\User;
use App\Models\WorkspaceFile;
use App\Services\AudioTranscriptionProvider;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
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
        $text = $transcription->transcribe(Storage::disk('local')->path($file->path), $file->original_name, $requester->openai_api_key);
        DB::table('audio_transcriptions')->where('id', $this->transcriptionId)->where('workspace_file_id', $this->fileId)->update([
            'status' => 'completed', 'transcript' => $text, 'error' => null, 'updated_at' => now(),
        ]);
    }

    public function failed(?Throwable $exception): void
    {
        DB::table('audio_transcriptions')->where('id', $this->transcriptionId)->where('workspace_file_id', $this->fileId)->update([
            'status' => 'failed', 'error' => 'Die Transkription ist fehlgeschlagen. Bitte versuche es erneut.', 'updated_at' => now(),
        ]);
    }
}
