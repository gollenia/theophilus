<?php

namespace App\Actions;

use App\Models\Article;
use App\Models\ArticleSearchSegment;
use App\Models\User;
use App\Models\Workspace;
use App\Services\ArticlePublicId;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** @phpstan-import-type SearchResult from ArticleSearchPreview */
class SearchArticles
{
    public function __construct(private SyncSemanticSearchIndex $syncSemanticSearchIndex, private ParseBibleReferences $bibleReferences, private ArticleSearchScope $scope, private ArticleSearchPreview $preview) {}

    /**
     * @param  array<string, mixed>  $filters
     * @return array{data: Collection<int, covariant SearchResult>, semantic_search_failed: bool}
     */
    public function handle(?Workspace $workspace, string $query, ?User $user = null, array $filters = []): array
    {
        $terms = $this->terms($query);
        if ($terms === []) {
            return ['data' => collect(), 'semantic_search_failed' => false];
        }

        $allowedIds = $workspace ? Article::query()->whereBelongsTo($workspace)->select('id') : Article::query()->where(function (Builder $query) use ($user): void {
            $query->whereHas('workspace.members', fn (Builder $members) => $members->whereKey($user->id))
                ->orWhereHas('shares', fn (Builder $shares) => $shares->where('recipient_user_id', $user->id)->whereNotNull('accepted_at'));
        })->select('id');
        $this->scope->apply($allowedIds, $filters);
        $titleMatches = $this->titleMatches($allowedIds, $terms);
        if (filter_var($filters['title_only'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
            $results = $titleMatches->map(fn (Article $article): array => $this->titleResult($article));

            return ['data' => $this->preview->addTo($results), 'semantic_search_failed' => false];
        }
        $contentMatches = $this->contentMatches($allowedIds, $terms);
        $classicalArticleIds = $titleMatches->pluck('id')
            ->merge($contentMatches->pluck('article_id'))
            ->map(fn (int $id): int => $id)
            ->unique()
            ->values();

        $configured = filled(config('services.semantic_search.token'));
        $semanticRanks = $configured && $this->syncSemanticSearchIndex->queueReloadIfNeeded()
            ? $this->syncSemanticSearchIndex->search($query)
            : null;
        $semanticSearchFailed = $configured && $semanticRanks === null;
        $semanticRanks ??= [];
        $semanticMatches = $this->semanticMatches($allowedIds, array_keys($semanticRanks))
            ->reject(fn (ArticleSearchSegment $segment): bool => $classicalArticleIds->contains($segment->article_id));

        $results = $this->rank($titleMatches, $contentMatches, $semanticMatches, $semanticRanks, $terms);
        $reference = $this->bibleReferences->query($query);
        $books = $reference ? [$reference['book']] : $this->bibleReferences->books($query);
        if ($books !== []) {
            $referenceQuery = DB::table('article_bible_references as refs')
                ->join('articles', 'articles.id', '=', 'refs.article_id')
                ->join('workspaces', 'workspaces.id', '=', 'articles.workspace_id')
                ->whereIn('articles.id', $allowedIds)->where('articles.is_template', false)->whereNull('articles.deleted_at')
                ->whereIn('refs.book', $books)
                ->select('articles.id as article_id', 'articles.public_uuid', 'articles.title', 'articles.workspace_id', 'workspaces.name as workspace_name', 'refs.block_id', 'refs.label', 'refs.translation');
            if ($reference) {
                $referenceQuery->where('refs.chapter', $reference['chapter'])
                    ->where('refs.verse_start', '<=', $reference['end'])->where('refs.verse_end', '>=', $reference['start'])
                    ->orderByRaw('CASE WHEN refs.verse_start = ? AND refs.verse_end = ? THEN 0 ELSE 1 END', [$reference['start'], $reference['end']]);
            }
            $matches = $referenceQuery->orderBy('articles.id')->orderBy('refs.id')->get()->map(fn (\stdClass $match): array => $this->referenceResult($match));
            $results = $matches->concat($results)->unique('article_id')->values();
        }

        return ['data' => $this->preview->addTo($results), 'semantic_search_failed' => $semanticSearchFailed];
    }

    /** @return SearchResult */
    private function referenceResult(\stdClass $match): array
    {
        return ['article_id' => $match->article_id, 'public_id' => ArticlePublicId::encode($match->public_uuid), 'title' => $match->title, 'workspace_id' => $match->workspace_id, 'workspace_name' => $match->workspace_name, 'block_id' => $match->block_id, 'heading_path' => null, 'excerpt' => $match->label, 'translation' => $match->translation];
    }

    /**
     * @param  array<int, string>  $terms
     * @param  Builder<Article>  $allowedIds
     * @return EloquentCollection<int, Article>
     */
    private function titleMatches(Builder $allowedIds, array $terms): EloquentCollection
    {
        return Article::query()
            ->whereIn('id', $allowedIds)->with('workspace:id,name')
            ->where('is_template', false)
            ->where(function (Builder $query) use ($terms): void {
                foreach ($terms as $term) {
                    $query->whereLike('title', "%{$term}%");
                }
            })
            ->get(['id', 'workspace_id', 'title', 'public_uuid']);
    }

    /**
     * @param  array<int, string>  $terms
     * @param  Builder<Article>  $allowedIds
     * @return EloquentCollection<int, ArticleSearchSegment>
     */
    private function contentMatches(Builder $allowedIds, array $terms): EloquentCollection
    {
        return ArticleSearchSegment::query()
            ->with('article:id,workspace_id,title,public_uuid', 'article.workspace:id,name')
            ->whereHas('article', fn (Builder $query) => $query->whereIn('id', $allowedIds)->where('is_template', false))
            ->where(function (Builder $query) use ($terms): void {
                foreach ($terms as $term) {
                    $query->where(function (Builder $query) use ($term): void {
                        $query->whereLike('plain_text', "%{$term}%")
                            ->orWhereLike('heading_path', "%{$term}%");
                    });
                }
            })
            ->orderBy('id')
            ->get()
            ->sortByDesc(fn (ArticleSearchSegment $segment): int => $this->classicalScore($segment, $terms))
            ->values();
    }

    /**
     * @param  array<int, int>  $segmentIds
     * @param  Builder<Article>  $allowedIds
     * @return EloquentCollection<int, ArticleSearchSegment>
     */
    private function semanticMatches(Builder $allowedIds, array $segmentIds): EloquentCollection
    {
        if ($segmentIds === []) {
            return new EloquentCollection;
        }

        return ArticleSearchSegment::query()
            ->with('article:id,workspace_id,title,public_uuid', 'article.workspace:id,name')
            ->whereKey($segmentIds)
            ->whereHas('article', fn (Builder $query) => $query->whereIn('id', $allowedIds)->where('is_template', false))
            ->get();
    }

    /**
     * @param  EloquentCollection<int, Article>  $titleMatches
     * @param  EloquentCollection<int, ArticleSearchSegment>  $contentMatches
     * @param  EloquentCollection<int, ArticleSearchSegment>  $semanticMatches
     * @param  array<int, int>  $semanticRanks
     * @param  array<int, string>  $terms
     * @return Collection<int, SearchResult>
     */
    private function rank(EloquentCollection $titleMatches, EloquentCollection $contentMatches, EloquentCollection $semanticMatches, array $semanticRanks, array $terms): Collection
    {
        $results = collect();

        foreach ($titleMatches as $article) {
            $results->put($article->id, ['score' => 1000, 'result' => $this->titleResult($article)]);
        }

        foreach ($contentMatches as $segment) {
            if (! $results->has($segment->article_id)) {
                $results->put($segment->article_id, [
                    'score' => 100 + $this->classicalScore($segment, $terms),
                    'result' => $this->segmentResult($segment, $terms),
                ]);
            }
        }

        foreach ($semanticMatches as $segment) {
            if (! $results->has($segment->article_id)) {
                $results->put($segment->article_id, [
                    'score' => 10 + (1 / ($semanticRanks[$segment->id] ?? 100)),
                    'result' => $this->segmentResult($segment, $terms),
                ]);
            }
        }

        return $results
            ->sortByDesc('score')
            ->pluck('result')
            ->values();
    }

    /** @param array<int, string> $terms */
    private function classicalScore(ArticleSearchSegment $segment, array $terms): int
    {
        return collect($terms)->sum(function (string $term) use ($segment): int {
            return (str_contains(mb_strtolower((string) $segment->heading_path), $term) ? 5 : 0)
                + (str_contains(mb_strtolower($segment->plain_text), $term) ? 2 : 0);
        });
    }

    /**
     * @return SearchResult
     */
    private function titleResult(Article $article): array
    {
        return [
            'article_id' => $article->id,
            'public_id' => $article->public_id,
            'title' => $article->title,
            'workspace_id' => $article->workspace_id,
            'workspace_name' => $article->workspace?->name,
            'block_id' => null,
            'heading_path' => null,
            'excerpt' => '',
        ];
    }

    /**
     * @param  array<int, string>  $terms
     * @return SearchResult
     */
    private function segmentResult(ArticleSearchSegment $segment, array $terms): array
    {
        return [
            'article_id' => $segment->article_id,
            'public_id' => $segment->article->public_id,
            'title' => $segment->article->title,
            'workspace_id' => $segment->article->workspace_id,
            'workspace_name' => $segment->article->workspace?->name,
            'block_id' => $segment->block_id,
            'heading_path' => $segment->heading_path,
            'excerpt' => $this->excerpt($segment->plain_text, $terms[0]),
        ];
    }

    /** @return array<int, string> */
    private function terms(string $query): array
    {
        return array_values(array_unique(array_filter(explode(' ', trim((string) preg_replace('/\s+/u', ' ', mb_strtolower($query)))))));
    }

    private function excerpt(string $text, string $term): string
    {
        $position = mb_stripos($text, $term);
        $start = max(0, ($position === false ? 0 : $position) - 60);
        $excerpt = mb_substr($text, $start, 180);

        return ($start > 0 ? '…' : '').$excerpt.(mb_strlen($text) > $start + 180 ? '…' : '');
    }
}
