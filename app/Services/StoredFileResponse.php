<?php

namespace App\Services;

use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\HeaderUtils;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StoredFileResponse
{
    public function image(string $originalPath, string $imagePath, ?string $originalMimeType = null): RedirectResponse|StreamedResponse
    {
        $disk = Storage::disk(config('filesystems.content_disk'));
        $headers = ['Cache-Control' => 'private, no-cache', 'X-Content-Type-Options' => 'nosniff'];
        if ($this->usesS3()) {
            $mimeType = $imagePath !== $originalPath ? 'image/webp' : ($originalMimeType ?? match (strtolower(pathinfo($imagePath, PATHINFO_EXTENSION))) {
                'jpg', 'jpeg' => 'image/jpeg',
                'png' => 'image/png',
                'webp' => 'image/webp',
                'gif' => 'image/gif',
                default => null,
            });
            if (in_array($mimeType, ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], true)) {
                $cacheKey = 'image-url:'.hash('sha256', ImageVariants::diskKey().'|'.$imagePath.'|'.$mimeType);
                $url = Cache::remember($cacheKey, now()->addMinutes(3), fn () => $disk->temporaryUrl($imagePath, now()->addMinutes(4), [
                    'ResponseContentType' => $mimeType,
                    'ResponseContentDisposition' => 'inline',
                    'ResponseCacheControl' => 'private, max-age=60',
                ]));

                return redirect()->away($url)->header('Cache-Control', 'private, no-store');
            }
        }

        return $disk->response($imagePath, null, $headers);
    }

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
