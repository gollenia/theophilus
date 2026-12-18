<?php

namespace App\Services;

use GdImage;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

class ImageVariants
{
    public const MAX_DIMENSIONS = ['thumb' => 320, 'card' => 768, 'content' => 1600, 'cover' => 1920];

    public function path(string $original, ?string $size, ?string $sourceBytes = null): ?string
    {
        $maximum = self::MAX_DIMENSIONS[$size ?? ''] ?? null;
        $disk = Storage::disk(config('filesystems.content_disk'));
        if (! $maximum || ! function_exists('imagecreatefromstring') || ! function_exists('imagewebp')) {
            return $sourceBytes !== null || $disk->exists($original) ? $original : null;
        }
        $record = $this->recordQuery($original, $size)->value('result_path');
        if (is_string($record)) {
            return $record;
        }
        if ($sourceBytes === null && ! $disk->exists($original)) {
            return null;
        }
        $variant = $this->directory($original).'/'.$size.'.webp';
        if ($disk->exists($variant)) {
            $this->remember($original, $size, $variant);

            return $variant;
        }
        try {
            $bytes = $sourceBytes ?? $disk->get($original);
            if (! is_string($bytes)) {
                return $original;
            }
            $info = getimagesizefromstring($bytes);
            if (! $info || $info[0] * $info[1] > 30_000_000) {
                return $original;
            }
            if (($info[2] === IMAGETYPE_WEBP && str_contains($bytes, 'ANIM')) || ($info[2] === IMAGETYPE_PNG && str_contains($bytes, 'acTL'))) {
                $this->remember($original, $size, $original);

                return $original;
            }
            $orientation = $info[2] === IMAGETYPE_JPEG ? $this->jpegOrientation($bytes) : 1;
            if ($orientation === null) {
                return $original;
            }
            $rotated = in_array($orientation, [5, 6, 7, 8], true);
            $sourceWidth = $rotated ? $info[1] : $info[0];
            $sourceHeight = $rotated ? $info[0] : $info[1];
            $longestSide = max($sourceWidth, $sourceHeight);
            if ($longestSide <= $maximum) {
                $this->remember($original, $size, $original);

                return $original;
            }
            $width = max(1, (int) round($sourceWidth * $maximum / $longestSide));
            $height = max(1, (int) round($sourceHeight * $maximum / $longestSide));
            $limit = ini_parse_quantity(ini_get('memory_limit'));
            $estimated = memory_get_usage(true) + $info[0] * $info[1] * 10 + $width * $height * 5 + 16 * 1024 * 1024;
            if ($limit > 0 && $estimated > $limit) {
                return $original;
            }
            $image = imagecreatefromstring($bytes);
            if (! $image) {
                return $original;
            }
            $image = $this->orient($image, $orientation);
            if (! $image) {
                return $original;
            }
            $sourceWidth = imagesx($image);
            $sourceHeight = imagesy($image);
            $resized = imagecreatetruecolor($width, $height);
            if (! $resized) {
                return $original;
            }
            imagealphablending($resized, false);
            imagesavealpha($resized, true);
            imagecopyresampled($resized, $image, 0, 0, 0, 0, $width, $height, $sourceWidth, $sourceHeight);
            ob_start();
            try {
                $written = imagewebp($resized, null, 82);
                $result = ob_get_contents();
            } finally {
                ob_end_clean();
            }
            if (! $written || ! is_string($result) || $result === '') {
                return $original;
            }

            if ($disk->put($variant, $result)) {
                $this->remember($original, $size, $variant);

                return $variant;
            }

            return $original;
        } catch (Throwable) {
            return $original;
        }
    }

    public function delete(string $original): void
    {
        DB::table('image_variant_records')->where('disk_key', self::diskKey())->where('original_hash', hash('sha256', $original))->delete();
        Storage::disk(config('filesystems.content_disk'))->deleteDirectory($this->directory($original));
    }

    public function warm(string $original): void
    {
        $disk = Storage::disk(config('filesystems.content_disk'));
        if (! $disk->exists($original)) {
            return;
        }
        $bytes = $disk->get($original);
        if (! is_string($bytes)) {
            return;
        }
        foreach (array_keys(self::MAX_DIMENSIONS) as $size) {
            $this->path($original, $size, $bytes);
        }
    }

    public static function diskKey(): string
    {
        $name = (string) config('filesystems.content_disk');
        $config = config('filesystems.disks.'.$name, []);

        return hash('sha256', json_encode([$name, $config['driver'] ?? null, $config['root'] ?? null, $config['bucket'] ?? null, $config['endpoint'] ?? null, $config['region'] ?? null], JSON_THROW_ON_ERROR));
    }

    private function recordQuery(string $original, string $size): Builder
    {
        return DB::table('image_variant_records')->where('disk_key', self::diskKey())->where('original_hash', hash('sha256', $original))->where('size', $size);
    }

    private function remember(string $original, string $size, string $result): void
    {
        DB::table('image_variant_records')->upsert([[
            'disk_key' => self::diskKey(), 'original_hash' => hash('sha256', $original), 'size' => $size, 'result_path' => $result,
        ]], ['disk_key', 'original_hash', 'size'], ['result_path']);
    }

    private function directory(string $original): string
    {
        return 'image-variants/'.hash('sha256', $original);
    }

    private function jpegOrientation(string $bytes): ?int
    {
        $exif = strpos($bytes, "Exif\0\0");
        if ($exif === false) {
            return 1;
        }
        $tiff = $exif + 6;
        $order = substr($bytes, $tiff, 2);
        if (! in_array($order, ['II', 'MM'], true)) {
            return null;
        }
        $word = $order === 'II' ? 'v' : 'n';
        $dword = $order === 'II' ? 'V' : 'N';
        $read = static function (string $format, int $offset, int $length) use ($bytes): ?int {
            if ($offset < 0 || $offset + $length > strlen($bytes)) {
                return null;
            }
            $result = unpack($format, $bytes, $offset);

            return $result === false ? null : $result[1];
        };
        if ($read($word, $tiff + 2, 2) !== 42) {
            return null;
        }
        $relativeOffset = $read($dword, $tiff + 4, 4);
        if ($relativeOffset === null) {
            return null;
        }
        $offset = $tiff + $relativeOffset;
        $count = $read($word, $offset, 2);
        if ($count === null || $count > 4096 || $offset + 2 + $count * 12 > strlen($bytes)) {
            return null;
        }
        for ($index = 0; $index < $count; $index++) {
            $entry = $offset + 2 + $index * 12;
            if ($read($word, $entry, 2) === 0x0112) {
                if ($read($word, $entry + 2, 2) !== 3 || $read($dword, $entry + 4, 4) !== 1) {
                    return null;
                }
                $orientation = $read($word, $entry + 8, 2);

                return $orientation !== null && $orientation >= 1 && $orientation <= 8 ? $orientation : null;
            }
        }

        return 1;
    }

    private function orient(GdImage $image, int $orientation): ?GdImage
    {
        if (in_array($orientation, [2, 5, 7], true)) {
            imageflip($image, IMG_FLIP_HORIZONTAL);
        } elseif ($orientation === 4) {
            imageflip($image, IMG_FLIP_VERTICAL);
        }
        $angle = match ($orientation) {
            3 => 180,
            5, 8 => 90,
            6, 7 => -90,
            default => 0,
        };
        if ($angle === 0) {
            return $image;
        }

        return imagerotate($image, $angle, 0) ?: null;
    }
}
