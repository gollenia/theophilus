<?php

namespace App\Services;

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;
use Symfony\Component\Process\Process;

class OpenAiTranscription implements AudioTranscriptionProvider
{
    public function transcribe(string $path, string $filename, string $apiKey): string
    {
        $parts = [$path];
        $directory = null;
        try {
            if (filesize($path) > 24_000_000 || $this->durationExceedsTenMinutes($path)) {
                $directory = storage_path('app/private/transcription-temp/'.Str::uuid());
                File::ensureDirectoryExists($directory, 0700, true);
                $process = new Process(['ffmpeg', '-nostdin', '-v', 'error', '-i', $path, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'libmp3lame', '-b:a', '32k', '-f', 'segment', '-segment_time', '600', '-reset_timestamps', '1', $directory.'/part-%05d.mp3']);
                $process->setTimeout(3600);
                $process->run();
                if (! $process->isSuccessful()) {
                    throw new RuntimeException('Die Audiodatei konnte nicht aufgeteilt werden.');
                }
                $parts = glob($directory.'/part-*.mp3') ?: [];
                sort($parts);
                if ($parts === []) {
                    throw new RuntimeException('Die Audiodatei enthält keine lesbaren Audioabschnitte.');
                }
            }
            $texts = [];
            foreach ($parts as $part) {
                if (filesize($part) > 24_000_000) {
                    throw new RuntimeException('Ein Audioabschnitt überschreitet die zulässige Größe.');
                }
                $stream = fopen($part, 'rb');
                if ($stream === false) {
                    throw new RuntimeException('Die Audiodatei konnte nicht gelesen werden.');
                }
                try {
                    $response = Http::withToken($apiKey)->timeout(300)
                        ->attach('file', $stream, $directory === null ? $filename : basename($part))
                        ->attach('languages[]', 'de')
                        ->post('https://api.openai.com/v1/audio/transcriptions', ['model' => config('services.openai.transcription_model', 'gpt-transcribe')]);
                    if (! $response->successful() || ! is_string($response->json('text'))) {
                        throw new RuntimeException('OpenAI konnte die Aufnahme nicht transkribieren.');
                    }
                    $texts[] = trim($response->json('text'));
                } finally {
                    if (is_resource($stream)) {
                        fclose($stream);
                    }
                }
            }

            return implode("\n\n", array_filter($texts, fn (string $text): bool => $text !== ''));
        } finally {
            if ($directory !== null) {
                File::deleteDirectory($directory);
            }
        }
    }

    private function durationExceedsTenMinutes(string $path): bool
    {
        $probe = new Process(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', $path]);
        $probe->setTimeout(30);
        $probe->run();

        return $probe->isSuccessful() && is_numeric(trim($probe->getOutput())) && (float) trim($probe->getOutput()) > 600;
    }
}
