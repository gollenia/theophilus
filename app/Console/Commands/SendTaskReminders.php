<?php

namespace App\Console\Commands;

use App\Models\InboxItem;
use App\Models\Task;
use App\Services\LocalizationContext;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class SendTaskReminders extends Command
{
    protected $signature = 'tasks:send-reminders';

    protected $description = 'Deliver due task reminders to the personal inbox';

    public function handle(): int
    {
        Task::query()->whereNotNull('remind_at')->where('remind_at', '<=', now())
            ->whereNull('reminded_at')->where('status', '!=', 'completed')
            ->orderBy('id')->chunkById(100, function ($tasks): void {
                app(LocalizationContext::class)->eachRecipient($tasks, function ($candidate): void {
                    DB::transaction(function () use ($candidate): void {
                        $task = Task::query()->whereKey($candidate->id)->lockForUpdate()->first();
                        if (! $task || $task->status === 'completed' || $task->reminded_at || ! $task->remind_at || $task->remind_at->isFuture()) {
                            return;
                        }
                        InboxItem::query()->create([
                            'recipient_id' => $task->user_id,
                            'workspace_id' => null,
                            'type' => 'task_reminder',
                            'title' => $task->title,
                            'payload' => ['task_id' => $task->id],
                        ]);
                        $task->forceFill(['reminded_at' => now()])->save();
                    });
                });
            });

        return self::SUCCESS;
    }
}
