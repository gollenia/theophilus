<?php

namespace App\Console\Commands;

use App\Actions\UpdateArticleSearchSegments;
use App\Models\ArticleDocument;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('search:reindex-articles')]
#[Description('Rebuild article search segments and queue semantic embeddings')]
class ReindexArticleSearch extends Command
{
    public function handle(UpdateArticleSearchSegments $updateArticleSearchSegments): int
    {
        $count = 0;

        ArticleDocument::query()
            ->with('article')
            ->whereHas('article')
            ->lazyById()
            ->each(function (ArticleDocument $document) use ($updateArticleSearchSegments, &$count): void {
                $updateArticleSearchSegments->handle($document);
                $count++;
            });

        $this->components->info("Article search index rebuilt for {$count} documents.");

        return self::SUCCESS;
    }
}
