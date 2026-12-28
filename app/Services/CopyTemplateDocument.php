<?php

namespace App\Services;

use App\Models\Article;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class CopyTemplateDocument
{
    public function copy(Article $source, Article $target): void
    {
        $source->loadMissing('document');
        foreach (['icon', 'icon_type', 'icon_color', 'cover_media_id', 'cover_focus_x', 'cover_focus_y'] as $field) {
            $target->setAttribute($field, $source->getAttribute($field));
        }
        $target->icon_path = $this->copyFile($source->icon_path);
        $target->cover_image_path = $source->cover_media_id ? $source->cover_image_path : $this->copyFile($source->cover_image_path);
        $target->save();
        $document = $source->document;
        $target->document()->create([
            // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
            'format' => $document?->format ?? 'plate',
            // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
            'schema_version' => $document?->schema_version ?? 1,
            // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
            'content' => $this->freshIds($document?->content ?? []),
            'content_version' => 1,
            // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
            'full_width' => $document?->full_width ?? false,
            // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
            'header_layout' => $document?->header_layout ?? 'standard',
            // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
            'cover_original_size' => $document?->cover_original_size ?? false,
            // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
            'font_family' => $document?->font_family ?? 'normal',
        ]);
    }

    /**
     * @param  array<array-key, mixed>  $nodes
     * @return array<array-key, mixed>
     */
    public function freshIds(array $nodes): array
    {
        foreach ($nodes as &$node) {
            if (! is_array($node)) {
                continue;
            }
            if (isset($node['id'])) {
                $node['id'] = (string) Str::uuid();
            }
            if (isset($node['children']) && is_array($node['children'])) {
                $node['children'] = $this->freshIds($node['children']);
            }
        }

        return $nodes;
    }

    private function copyFile(?string $path): ?string
    {
        if (! $path) {
            return null;
        }
        $copy = dirname($path).'/'.Str::uuid().'.'.pathinfo($path, PATHINFO_EXTENSION);
        if (! Storage::disk(config('filesystems.content_disk'))->copy($path, $copy)) {
            throw new RuntimeException('Die Bilddatei konnte nicht kopiert werden.');
        }

        return $copy;
    }
}
