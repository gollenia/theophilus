<?php

namespace App\Jobs;

use App\Models\Article;
use App\Models\User;
use App\Services\LocalizationContext;
use App\Services\PdfDocumentRenderer;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Throwable;

class GenerateArticlePdf implements ShouldQueue
{
    use Queueable;

    public int $timeout = 120;

    public int $tries = 1;

    public function __construct(public string $exportId, public int $articleId, public int $userId) {}

    public function handle(PdfDocumentRenderer $renderer): void
    {
        $key = 'pdf-export:'.$this->exportId;
        $state = Cache::get($key);
        if (! is_array($state) || ! is_array($state['content'] ?? null)) {
            return;
        }
        $article = Article::query()->findOrFail($this->articleId);
        $user = User::query()->findOrFail($this->userId);
        Gate::forUser($user)->authorize('view', $article);
        $pdf = app(LocalizationContext::class)->runFor($user, fn () => $renderer->render($article, $user, $state['content'], $state['font_family']));
        if (! Storage::disk('local')->put('pdf-exports/'.$this->exportId.'.pdf', $pdf)) {
            throw new \RuntimeException('PDF konnte nicht gespeichert werden.');
        }
        unset($state['content']);
        $state['status'] = 'ready';
        Cache::put($key, $state, now()->addHour());
    }

    public function failed(?Throwable $exception): void
    {
        $key = 'pdf-export:'.$this->exportId;
        $state = Cache::get($key);
        if (! is_array($state)) {
            return;
        }
        unset($state['content']);
        $state['status'] = 'failed';
        Cache::put($key, $state, now()->addHour());
    }
}
