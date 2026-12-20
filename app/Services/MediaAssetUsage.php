<?php

namespace App\Services;

use App\Models\Article;
use App\Models\MediaAsset;
use Illuminate\Support\Collection;

class MediaAssetUsage
{
    /**
     * @param  iterable<Article>  $articles
     * @return array<int, list<array{id: int, title: string, deleted: bool}>>
     */
    public function byArticle(iterable $articles): array
    {
        $usages = [];

        foreach ($articles as $article) {
            $ids = [];
            if ($article->cover_media_id !== null) {
                $ids[$article->cover_media_id] = true;
            }
            $document = $article->getRelationValue('document');
            $this->collectIds($document === null ? [] : ($document->content ?? []), $ids);

            foreach (array_keys($ids) as $id) {
                $usages[$id][] = ['id' => $article->id, 'title' => $article->title, 'deleted' => $article->trashed()];
            }
        }

        return $usages;
    }

    /**
     * @param  array<mixed>  $nodes
     * @return list<int>
     */
    public function ids(array $nodes): array
    {
        $ids = [];
        $this->collectIds($nodes, $ids);

        return array_keys($ids);
    }

    /**
     * @param  array<mixed>  $nodes
     * @param  array<int, true>  $ids
     */
    private function collectIds(array $nodes, array &$ids): void
    {
        foreach ($nodes as $node) {
            if (! is_array($node)) {
                continue;
            }
            if (($node['type'] ?? null) === 'img' && is_numeric($node['asset_id'] ?? null)) {
                $ids[(int) $node['asset_id']] = true;
            }
            if (is_array($node['children'] ?? null)) {
                $this->collectIds($node['children'], $ids);
            }
        }
    }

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
