<?php

namespace App\Actions;

use App\Models\Article;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * @phpstan-type SearchResult array{article_id: int, public_id: ?string, title: string, workspace_id: int, workspace_name: ?string, block_id: ?string, heading_path: ?string, excerpt: string, ...}
 */
class ArticleSearchPreview
{
    private const PREVIEW_LENGTH = 800;

    /**
     * @param  Collection<int, covariant SearchResult>  $results
     * @return Collection<int, covariant SearchResult>
     */
    public function addTo(Collection $results): Collection
    {
        if ($results->isEmpty()) {
            return collect();
        }
        $ids = $results->pluck('article_id')->all();
        $articles = Article::query()->whereIn('id', $ids)->with('workspace:id,slug')->get([
            'id', 'workspace_id', 'icon', 'icon_type', 'icon_color', 'cover_image_path', 'cover_focus_x', 'cover_focus_y', 'updated_at',
        ])->keyBy('id');
        $length = DB::connection()->getDriverName() === 'sqlite' ? 'LENGTH' : 'CHAR_LENGTH';
        $segments = DB::table('article_search_segments')->whereIn('article_id', $ids)
            ->select('article_id', 'id')
            ->selectRaw('SUBSTR(plain_text, 1, ?) AS plain_text', [self::PREVIEW_LENGTH])
            ->selectRaw("SUM($length(plain_text) + 1) OVER (PARTITION BY article_id ORDER BY id) - $length(plain_text) - 1 AS preceding_length");
        $starts = DB::query()->fromSub($segments, 'segments')
            ->select('article_id', 'id')->selectRaw('SUBSTR(plain_text, 1, CAST(? - preceding_length AS INTEGER)) AS plain_text', [self::PREVIEW_LENGTH])
            ->where('preceding_length', '<', self::PREVIEW_LENGTH)
            ->orderBy('article_id')->orderBy('id')->get()->groupBy('article_id');

        return $results->map(function (array $result) use ($articles, $starts): array {
            $article = $articles->get($result['article_id']);
            if (! $article || ! $article->workspace) {
                return $result;
            }
            $params = ['workspace' => $article->workspace->slug, 'article' => $article->id];
            $text = $starts->get($article->id, collect())->pluck('plain_text')->implode(' ');

            return [...$result,
                'icon' => $article->icon,
                'icon_type' => $article->icon_type,
                'icon_color' => $article->icon_color,
                'icon_url' => $article->icon_type === 'upload' ? route('articles.icon.show', $params, false).'?v='.$article->updated_at?->getTimestamp() : null,
                'cover_url' => $article->cover_image_path ? route('articles.cover-image.show', [...$params, 'size' => 'thumb'], false) : null,
                'cover_focus_x' => $article->cover_focus_x ?? 50,
                'cover_focus_y' => $article->cover_focus_y ?? 50,
                'preview' => mb_substr($text, 0, self::PREVIEW_LENGTH),
            ];
        });
    }
}
