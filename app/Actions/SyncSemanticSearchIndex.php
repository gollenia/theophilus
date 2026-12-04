<?php

namespace App\Actions;

use App\Jobs\ReloadArticleSemanticIndex;
use App\Models\ArticleSearchEmbedding;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class SyncSemanticSearchIndex
{
    private const EmbeddingModel = 'jinaai/jina-embeddings-v2-base-de';

    private const ReloadLock = 'article-semantic-search:reload';

    public function reload(): void
    {
        $this->client()->post('/internal/index/reload', $this->vectorPayload(
            articleId: null,
            embeddings: ArticleSearchEmbedding::query()
                ->with('segment:id,article_id')
                ->where('model', self::EmbeddingModel)
                ->get(),
        ))->throw();
    }

    public function queueReloadIfNeeded(): bool
    {
        if (! filled(config('services.semantic_search.token'))) {
            return false;
        }

        try {
            $initialized = $this->client()->get('/internal/health')->throw()->json('initialized') === true;
        } catch (Throwable $exception) {
            Log::warning('Article semantic index health check failed.', ['exception' => $exception]);

            return false;
        }

        if ($initialized) {
            return true;
        }

        $lock = Cache::lock(self::ReloadLock, 300);
        if (! $lock->get()) {
            return true;
        }

        try {
            ReloadArticleSemanticIndex::dispatch($lock->owner())->onConnection('database');
        } catch (Throwable $exception) {
            $lock->release();
            Log::warning('Article semantic index reload could not be queued.', ['exception' => $exception]);

            return false;
        }

        return true;
    }

    public static function releaseReloadLock(?string $owner): void
    {
        if ($owner !== null) {
            Cache::restoreLock(self::ReloadLock, $owner)->release();
        }
    }

    /** @param Collection<int, ArticleSearchEmbedding> $embeddings */
    public function replaceArticle(int $articleId, Collection $embeddings): void
    {
        $this->client()->post('/internal/index/delete-article', ['article_id' => $articleId])->throw();

        if ($embeddings->isEmpty()) {
            return;
        }

        $this->client()->post('/internal/index/upsert', $this->vectorPayload($articleId, $embeddings))->throw();
    }

    /**
     * @param  list<array{id: string, text: string}>  $passages
     * @return array<string, array<int, float>>
     */
    public function embed(array $passages): array
    {
        $items = $this->client()->post('/internal/embed/passages', $passages)->throw()->json();
        if (! is_array($items)) {
            return [];
        }

        $vectors = [];
        foreach ($items as $item) {
            if (! is_array($item) || ! isset($item['id']) || ! is_array($item['vector'])) {
                continue;
            }

            $vectors[(string) $item['id']] = array_map(
                static fn (mixed $value): float => (float) $value,
                $item['vector'],
            );
        }

        return $vectors;
    }

    /** @return array<int, int>|null */
    public function search(string $query): ?array
    {
        try {
            $results = $this->client()->post('/internal/search', ['query' => $query, 'limit' => 100])->throw()->json('results', []);
        } catch (Throwable $exception) {
            Log::warning('Article semantic search failed.', ['exception' => $exception]);

            return null;
        }

        $ranks = [];
        foreach ($results as $rank => $result) {
            $segmentId = (int) ($result['segment_id'] ?? 0);
            if ($segmentId > 0 && ! isset($ranks[$segmentId])) {
                $ranks[$segmentId] = $rank + 1;
            }
        }

        return $ranks;
    }

    private function client(): PendingRequest
    {
        return Http::baseUrl((string) config('services.semantic_search.url'))
            ->withHeader('X-Internal-Token', (string) config('services.semantic_search.token'))
            ->connectTimeout(2)
            ->timeout(15)
            ->retry([100, 500]);
    }

    /**
     * @param  Collection<int, ArticleSearchEmbedding>  $embeddings
     * @return list<array{id: string, article_id: int, segment_id: int, vector: array<int, float>}>
     */
    private function vectorPayload(?int $articleId, Collection $embeddings): array
    {
        $payload = [];

        foreach ($embeddings as $embedding) {
            $vector = unpack('g*', $embedding->embedding);
            if ($vector === false) {
                continue;
            }

            $embeddingArticleId = $articleId ?? $embedding->segment?->article_id;
            if ($embeddingArticleId === null) {
                continue;
            }

            $payload[] = [
                'id' => (string) $embedding->id,
                'article_id' => $embeddingArticleId,
                'segment_id' => $embedding->article_search_segment_id,
                'vector' => array_map(static fn (mixed $value): float => (float) $value, array_values($vector)),
            ];
        }

        return $payload;
    }
}
