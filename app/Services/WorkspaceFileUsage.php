<?php

namespace App\Services;

use App\Models\Article;
use App\Models\WorkspaceFile;
use Illuminate\Support\Collection;

class WorkspaceFileUsage
{
    /** @param array<mixed> $nodes
     * @return list<int>
     */
    public function ids(array $nodes): array
    {
        $ids = [];
        foreach ($nodes as $node) {
            if (! is_array($node)) {
                continue;
            }
            if (in_array($node['type'] ?? null, ['file', 'audio'], true) && is_numeric($node['file_id'] ?? null)) {
                $ids[] = (int) $node['file_id'];
            }
            if (is_array($node['children'] ?? null)) {
                $ids = [...$ids, ...$this->ids($node['children'])];
            }
        }

        return array_values(array_unique($ids));
    }

    /** @param Collection<int, Article>|null $articles
     * @return Collection<int, array{id: int, title: string, deleted: bool}>
     */
    public function articles(WorkspaceFile $file, ?Collection $articles = null): Collection
    {
        $articles ??= Article::withTrashed()->where('workspace_id', $file->workspace_id)->with('document')->get();

        return $articles->filter(function (Article $article) use ($file): bool {
            $document = $article->getRelationValue('document');

            return in_array($file->id, $this->ids($document === null ? [] : ($document->content ?? [])), true);
        })
            ->map(fn (Article $article): array => ['id' => $article->id, 'title' => $article->title, 'deleted' => $article->trashed()])
            ->values();
    }
}
