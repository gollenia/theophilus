<?php

namespace App\Actions;

use App\Jobs\GenerateArticleEmbeddings;
use App\Models\ArticleDocument;
use Illuminate\Support\Facades\DB;

class UpdateArticleSearchSegments
{
    public function __construct(private ExtractArticleSearchSegments $extractArticleSearchSegments, private BibleReferenceIndex $bibleReferenceIndex) {}

    public function handle(ArticleDocument $document): void
    {
        $article = $document->article;
        if ($article === null) {
            return;
        }

        $content = $document->getAttribute('content');
        if (! is_array($content)) {
            return;
        }

        $segments = $this->extractArticleSearchSegments->handle($content);

        DB::transaction(function () use ($article, $segments, $document): void {
            $article->searchSegments()->delete();

            if ($segments !== []) {
                $article->searchSegments()->createMany(array_map(
                    fn (array $segment): array => [...$segment, 'indexed_at' => now()],
                    $segments,
                ));
            }
            $this->bibleReferenceIndex->update($document);
        });

        if (filled(config('services.semantic_search.token'))) {
            GenerateArticleEmbeddings::dispatch($article->id)
                ->onConnection('database')
                ->afterCommit();
        }
    }
}
