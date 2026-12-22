<?php

namespace App\Jobs;

use App\Mail\SharedArticleMail;
use App\Models\Article;
use App\Models\ArticlePublicShare;
use App\Models\User;
use App\Services\LocalizationContext;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Throwable;

class SendSharedArticleMail implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var list<int> */
    public array $backoff = [10, 30, 60];

    public function __construct(
        public int $articleId,
        public int $userId,
        public string $recipient,
        public ?int $shareId = null,
        public ?string $pdfPath = null,
    ) {}

    public function handle(): void
    {
        $article = Article::query()->find($this->articleId);
        $user = User::query()->find($this->userId);
        if (! $article || ! $user || ! $user->is_active || ! $user->workspaces()->whereKey($article->workspace_id)->wherePivotIn('role', ['owner', 'editor'])->exists()) {
            $this->deletePdf();

            return;
        }
        $share = $this->shareId ? ArticlePublicShare::query()->whereKey($this->shareId)->where('article_id', $article->id)->first() : null;
        if ($this->shareId && ! $share) {
            return;
        }
        if ($this->pdfPath !== null && ! Storage::disk('local')->exists($this->pdfPath)) {
            throw new \RuntimeException('PDF-Anhang ist nicht mehr verfügbar.');
        }
        app(LocalizationContext::class)->runFor($user, fn () => Mail::to($this->recipient)->send(new SharedArticleMail($article->title ?: __('messages.untitled'), $user->name, $share?->token, $share?->password_hash !== null, $this->pdfPath)));
        $this->deletePdf();
    }

    public function failed(?Throwable $exception): void
    {
        $this->deletePdf();
    }

    private function deletePdf(): void
    {
        if ($this->pdfPath !== null) {
            Storage::disk('local')->delete($this->pdfPath);
        }
    }
}
