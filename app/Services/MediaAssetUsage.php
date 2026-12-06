<?php

namespace App\Services;

use App\Models\Article;
use App\Models\MediaAsset;
use Illuminate\Support\Collection;

class MediaAssetUsage
{
    /**
     * @param  Collection<int, Article>|null  $articles
     * @return Collection<int, array{id: int, title: string, deleted: bool}>
     */
    public function articles(MediaAsset $asset, ?Collection $articles = null): Collection
    {
        $articles ??= Article::withTrashed()->where('workspace_id', $asset->workspace_id)->with('document')->get();

        return $articles
            // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
            ->filter(fn (Article $article): bool => $article->cover_media_id === $asset->id || $this->contains($article->document?->content ?? [], $asset->id))
            ->map(fn (Article $article): array => ['id' => $article->id, 'title' => $article->title, 'deleted' => $article->trashed()])
            ->values();
    }

    /** @param array<mixed> $nodes */
    public function contains(array $nodes, int $id): bool
    {
        foreach ($nodes as $node) {
            if (! is_array($node)) {
                continue;
            }
            if (($node['type'] ?? null) === 'img' && is_numeric($node['asset_id'] ?? null) && (int) $node['asset_id'] === $id) {
                return true;
            }
            if (isset($node['children']) && is_array($node['children']) && $this->contains($node['children'], $id)) {
                return true;
            }
        }

        return false;
    }
}
