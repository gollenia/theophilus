<?php

namespace App\Jobs;

use App\Actions\SyncSemanticSearchIndex;
use App\Models\Article;
use App\Models\ArticleSearchEmbedding;
use App\Models\ArticleSearchSegment;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class GenerateArticleEmbeddings implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $timeout = 60;

    public int $uniqueFor = 300;

    /** @var array<int, int> */
    public array $backoff = [5, 30];

    public function __construct(public int $articleId) {}

    public function uniqueId(): string
    {
        return (string) $this->articleId;
    }

    public function handle(SyncSemanticSearchIndex $syncSemanticSearchIndex): void
    {
        $article = Article::withTrashed()->find($this->articleId);
        if ($article === null || $article->trashed()) {
            $syncSemanticSearchIndex->replaceArticle($this->articleId, new Collection);

            return;
        }

        $segments = $article->searchSegments()->get();
        if ($segments->isEmpty()) {
            $syncSemanticSearchIndex->replaceArticle($article->id, new Collection);

            return;
        }

        $vectors = $syncSemanticSearchIndex->embed($this->passages($segments));

        $embeddings = DB::transaction(function () use ($segments, $vectors): Collection {
            ArticleSearchEmbedding::query()
                ->whereIn('article_search_segment_id', $segments->pluck('id'))
                ->delete();

            return $segments->map(function (ArticleSearchSegment $segment) use ($vectors): ArticleSearchEmbedding {
                $segmentId = (string) $segment->id;
                if (! array_key_exists($segmentId, $vectors)) {
                    throw new RuntimeException("The semantic search service did not return an embedding for segment {$segmentId}.");
                }

                $vector = $vectors[$segmentId];

                return ArticleSearchEmbedding::query()->create([
                    'article_search_segment_id' => $segment->id,
                    'model' => 'jinaai/jina-embeddings-v2-base-de',
                    'content_hash' => hash('sha256', $segment->plain_text),
                    'dimension' => count($vector),
                    'embedding' => pack('g*', ...$vector),
                ]);
            });
        });

        $syncSemanticSearchIndex->replaceArticle($article->id, $embeddings);
    }

    /**
     * @param  Collection<int, ArticleSearchSegment>  $segments
     * @return list<array{id: string, text: string}>
     */
    private function passages(Collection $segments): array
    {
        $passages = [];

        foreach ($segments as $segment) {
            $passages[] = [
                'id' => (string) $segment->id,
                'text' => $segment->plain_text,
            ];
        }

        return $passages;
    }
}
