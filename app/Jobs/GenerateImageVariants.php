<?php

namespace App\Jobs;

use App\Models\MediaAsset;
use App\Services\ImageVariants;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class GenerateImageVariants implements ShouldQueue
{
    use Queueable;

    public int $tries = 2;

    public function __construct(public int $mediaAssetId) {}

    public function handle(ImageVariants $variants): void
    {
        $asset = MediaAsset::query()->find($this->mediaAssetId);
        if ($asset === null) {
            return;
        }
        $path = $asset->path;
        $variants->warm($path);
        if (! MediaAsset::query()->where('path', $path)->exists()) {
            $variants->delete($path);
        }
    }
}
