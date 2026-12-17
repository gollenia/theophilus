<?php

namespace App\Services;

use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Laravel\Ai\Ai;
use Laravel\Ai\Files\Audio;
use Laravel\Ai\Transcription;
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
            $provider = Ai::build([
                'driver' => 'openai',
                'key' => $apiKey,
                'models' => ['transcription' => ['default' => config('services.openai.transcription_model', 'gpt-transcribe')]],
            ]);
            foreach ($parts as $part) {
                if (filesize($part) > 24_000_000) {
                    throw new RuntimeException('Ein Audioabschnitt überschreitet die zulässige Größe.');
                }
                $response = Transcription::of(Audio::fromPath($part)->as($directory === null ? $filename : basename($part)))
                    ->language('de')
                    ->timeout(300)
                    ->generate(provider: [$provider]);
                if ($response->raw !== null && ! is_string($response->raw->json('text'))) {
                    throw new RuntimeException('OpenAI konnte die Aufnahme nicht transkribieren.');
                }
                $texts[] = trim($response->text);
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
