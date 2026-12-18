<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

class MigrateContentFiles extends Command
{
    protected $signature = 'files:migrate-to-s3 {--execute : Dateien tatsächlich kopieren}';

    protected $description = 'Kopiert lokale Inhalte nach S3 und prüft ihre SHA-256-Prüfsummen.';

    private const DIRECTORIES = ['avatars', 'workspace-files', 'media-assets', 'article-cover-images', 'workspace-icons', 'collection-icons', 'article-icons'];

    public function handle(): int
    {
        $source = Storage::disk('local');
        $paths = [];
        foreach (self::DIRECTORIES as $directory) {
            array_push($paths, ...$source->allFiles($directory));
        }
        if (! $this->option('execute')) {
            $this->info(count($paths).' Dateien gefunden. Mit --execute werden sie nach S3 kopiert und überprüft.');

            return self::SUCCESS;
        }

        $target = Storage::disk('s3');
        $copied = 0;
        $existing = 0;
        try {
            foreach ($paths as $path) {
                $sourceHash = $this->hash($source, $path);
                if ($target->exists($path)) {
                    if (! hash_equals($sourceHash, $this->hash($target, $path))) {
                        throw new RuntimeException("Zieldatei unterscheidet sich: {$path}");
                    }
                    $existing++;

                    continue;
                }
                $stream = $source->readStream($path);
                if (! is_resource($stream)) {
                    throw new RuntimeException("Quelldatei nicht lesbar: {$path}");
                }
                try {
                    if (! $target->put($path, $stream)) {
                        throw new RuntimeException("Kopieren fehlgeschlagen: {$path}");
                    }
                } finally {
                    fclose($stream);
                }
                if (! hash_equals($sourceHash, $this->hash($target, $path)) || ! hash_equals($sourceHash, $this->hash($source, $path))) {
                    throw new RuntimeException("Prüfsumme stimmt nicht überein: {$path}");
                }
                $copied++;
            }
        } catch (Throwable $exception) {
            report($exception);
            $this->error('Migration fehlgeschlagen. Bereits vorhandene Dateien wurden nicht überschrieben; Details stehen im Log.');

            return self::FAILURE;
        }
        $this->info("{$copied} Dateien kopiert und überprüft; {$existing} waren bereits identisch vorhanden.");

        return self::SUCCESS;
    }

    private function hash(Filesystem $disk, string $path): string
    {
        $stream = $disk->readStream($path);
        if (! is_resource($stream)) {
            throw new RuntimeException("Datei nicht lesbar: {$path}");
        }
        try {
            $hash = hash_init('sha256');
            if (hash_update_stream($hash, $stream) !== $disk->size($path)) {
                throw new RuntimeException("Prüfsumme fehlgeschlagen: {$path}");
            }

            return hash_final($hash);
        } finally {
            fclose($stream);
        }
    }
}
