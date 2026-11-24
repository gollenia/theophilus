<?php

namespace App\Jobs;

use App\Actions\SyncSemanticSearchIndex;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class ReloadArticleSemanticIndex implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var array<int, int> */
    public array $backoff = [5, 30];

    public function __construct(public ?string $lockOwner = null) {}

    public function handle(SyncSemanticSearchIndex $syncSemanticSearchIndex): void
    {
        $syncSemanticSearchIndex->reload();
        SyncSemanticSearchIndex::releaseReloadLock($this->lockOwner);
    }

    public function failed(?Throwable $exception): void
    {
        SyncSemanticSearchIndex::releaseReloadLock($this->lockOwner);
    }
}
