<?php

namespace App\Jobs;

use App\Models\Article;
use App\Models\User;
use App\Services\LocalizationContext;
use App\Services\PdfDocumentRenderer;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class PrepareSharedArticlePdf implements ShouldQueue
{
    use Queueable;

    public int $timeout = 120;

    public int $tries = 1;

    public function __construct(public int $articleId, public int $userId, public string $recipient) {}

    public function handle(PdfDocumentRenderer $renderer): void
    {
        $article = Article::query()->find($this->articleId);
        $user = User::query()->find($this->userId);
        if (! $article || ! $user || ! $user->is_active || ! $user->workspaces()->whereKey($article->workspace_id)->wherePivotIn('role', ['owner', 'editor'])->exists()) {
            return;
        }
        $document = $article->document()->first();
        $pdf = app(LocalizationContext::class)->runFor($user, fn () => $renderer->render($article, $user, $document->content ?? [], $document->font_family ?? 'normal'));
        $path = 'pdf-exports/mail-'.Str::uuid().'.pdf';
        if (! Storage::disk('local')->put($path, $pdf)) {
            throw new RuntimeException('PDF konnte nicht gespeichert werden.');
        }
        try {
            SendSharedArticleMail::dispatch($article->id, $user->id, $this->recipient, null, $path)
                ->onConnection('database')->onQueue('default')->afterCommit();
        } catch (\Throwable $exception) {
            Storage::disk('local')->delete($path);
            throw $exception;
        }
    }
}
