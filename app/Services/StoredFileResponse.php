<?php

namespace App\Services;

use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\HeaderUtils;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StoredFileResponse
{
    /** @param array<string, string> $headers */
    public function inline(string $path, string $mimeType, array $headers): BinaryFileResponse|RedirectResponse
    {
        $disk = Storage::disk(config('filesystems.content_disk'));
        if ($this->usesS3()) {
            return redirect()->away($disk->temporaryUrl($path, now()->addMinutes(5), [
                'ResponseContentType' => $mimeType,
                'ResponseContentDisposition' => 'inline',
            ]));
        }

        return response()->file($disk->path($path), $headers);
    }

    /** @param array<string, string> $headers */
    public function download(string $path, string $filename, string $mimeType, array $headers): RedirectResponse|StreamedResponse
    {
        $disk = Storage::disk(config('filesystems.content_disk'));
        if ($this->usesS3()) {
            $fallback = str_replace('%', '', Str::ascii($filename)) ?: 'download';
            $disposition = HeaderUtils::makeDisposition('attachment', $filename, $fallback);

            return redirect()->away($disk->temporaryUrl($path, now()->addMinutes(5), [
                'ResponseContentType' => $mimeType,
                'ResponseContentDisposition' => $disposition,
            ]));
        }

        return $disk->download($path, $filename, $headers);
    }

    private function usesS3(): bool
    {
        return config('filesystems.disks.'.config('filesystems.content_disk').'.driver') === 's3';
    }
}
