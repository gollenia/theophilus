<?php

namespace App\Console\Commands;

use App\Services\ArticleReminders;
use App\Services\LocalizationContext;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class SendArticleReminders extends Command
{
    protected $signature = 'articles:send-reminders';

    protected $description = 'Deliver due page reminders to the personal inbox';

    public function handle(ArticleReminders $reminders): int
    {
        $due = DB::table('article_reminders')->select('id', 'user_id')->whereNull('sent_at')->where('remind_at', '<=', now()->utc());
        $due->chunkById(100, function ($batch) use ($reminders): void {
            app(LocalizationContext::class)->eachRecipient($batch, fn ($candidate) => $reminders->deliver($candidate->id));
        });

        return self::SUCCESS;
    }
}
