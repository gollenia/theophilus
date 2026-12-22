<?php

namespace App\Services;

use App\Models\Article;
use App\Models\InboxItem;
use App\Models\User;
use App\Services\Calendar\CalendarEntry;
use App\Services\Calendar\CalendarEventSource;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class ArticleReminders implements CalendarEventSource
{
    public function date(User $user, Article $article): ?string
    {
        return DB::table('article_reminders')->where('user_id', $user->id)->where('article_id', $article->id)->value('reminder_date');
    }

    public function set(User $user, Article $article, ?CarbonImmutable $date): void
    {
        $key = ['user_id' => $user->id, 'article_id' => $article->id];
        if (! $date) {
            DB::table('article_reminders')->where($key)->delete();

            return;
        }

        DB::transaction(function () use ($key, $date): void {
            $values = ['reminder_date' => $date->toDateString(), 'remind_at' => $date->utc(), 'sent_at' => null];
            DB::table('article_reminders')->insertOrIgnore([...$key, ...$values]);
            DB::table('article_reminders')->where($key)->where('reminder_date', '!=', $date->toDateString())->update($values);
        });
    }

    /** @return Builder<Article> */
    private function pages(int $userId): Builder
    {
        return Article::query()->whereNull('articles.collection_id')->where('articles.is_template', false)
            ->where(function (Builder $query) use ($userId): void {
                $query->whereIn('articles.workspace_id', DB::table('workspace_user')->select('workspace_id')->where('user_id', $userId))
                    ->orWhereHas('shares', fn (Builder $shares) => $shares->where('recipient_user_id', $userId)->whereNotNull('accepted_at'));
            });
    }

    public function entries(User $user, CarbonImmutable $start, CarbonImmutable $end): iterable
    {
        $rows = $this->pages($user->id)
            ->join('article_reminders as reminders', 'reminders.article_id', '=', 'articles.id')
            ->join('workspaces', 'workspaces.id', '=', 'articles.workspace_id')
            ->where('reminders.user_id', $user->id)
            ->where('reminders.reminder_date', '>=', $start->toDateString())
            ->where('reminders.reminder_date', '<', $end->toDateString())
            ->toBase()->get(['articles.id', 'articles.title', 'workspaces.slug', 'reminders.reminder_date']);
        foreach ($rows as $row) {
            yield new CalendarEntry(
                id: 'article_reminder:'.$row->id,
                type: 'article_reminder',
                title: __('messages.reminder', ['title' => $row->title ?: __('messages.no_title')]),
                start: $row->reminder_date,
                end: CarbonImmutable::parse($row->reminder_date)->addDay()->toDateString(),
                allDay: true,
                url: route('articles.show', ['workspace' => $row->slug, 'article' => $row->id], false),
                color: '#7c3aed',
            );
        }
    }

    public function deliver(int $id): void
    {
        DB::transaction(function () use ($id): void {
            $reminder = DB::table('article_reminders')->where('id', $id)->whereNull('sent_at')
                ->where('remind_at', '<=', now()->utc())->lockForUpdate()->first();
            if (! $reminder) {
                return;
            }
            $article = $this->pages($reminder->user_id)->whereKey($reminder->article_id)->first();
            if (! $article) {
                DB::table('article_reminders')->where('id', $id)->delete();

                return;
            }
            InboxItem::query()->create([
                'recipient_id' => $reminder->user_id,
                'article_id' => $article->id,
                'workspace_id' => $article->workspace_id,
                'type' => 'article_reminder',
            ]);
            DB::table('article_reminders')->where('id', $id)->update(['sent_at' => now()->utc()]);
        });
    }
}
