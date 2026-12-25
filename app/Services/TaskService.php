<?php

namespace App\Services;

use App\Models\Task;
use Carbon\CarbonImmutable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class TaskService
{
    public function __construct(private TaskSubtaskService $subtasks) {}

    /** @param array<string, mixed> $data */
    public function update(Task $task, array $data): Task
    {
        return DB::transaction(function () use ($task, $data): Task {
            $task = Task::query()->whereKey($task->id)->lockForUpdate()->firstOrFail();
            $oldStatus = $task->status;
            $task->fill($data);
            if ($task->isDirty('status')) {
                if ($task->status === 'completed') {
                    $this->subtasks->completeAll($task);
                }
                $task->archived_at = null;
                $task->archive_restored_at = null;
                $task->completed_at = $task->status === 'completed' ? now() : null;
            }
            if ($task->recurrence_basis === 'schedule' && $task->due_date) {
                if ($task->isDirty(['due_date', 'recurrence_interval', 'recurrence_basis']) || ! $task->recurrence_anchor_date) {
                    $task->recurrence_anchor_date = $task->due_date;
                }
            } else {
                $task->recurrence_anchor_date = null;
            }
            if ($task->isDirty(['due_date', 'due_time', 'timezone', 'reminder_minutes'])) {
                $task->reminded_at = null;
            }
            $task->remind_at = $task->due_date && $task->reminder_minutes !== null
                ? CarbonImmutable::parse($task->due_date->format('Y-m-d').' '.($task->due_time ?: '09:00:00'), $task->timezone)->subMinutes($task->reminder_minutes)->utc()
                : null;
            $task->save();
            if ($oldStatus !== 'completed' && $task->status === 'completed' && $task->recurrence_interval && $task->due_date) {
                $this->createNextOccurrence($task);
            }

            return $task;
        });
    }

    private function createNextOccurrence(Task $task): void
    {
        if (! $task->due_date || ! $task->recurrence_interval || Task::query()->where('previous_task_id', $task->id)->exists()) {
            return;
        }
        $now = CarbonImmutable::now($task->timezone);
        $base = $task->recurrence_basis === 'completion' ? $now : CarbonImmutable::parse(($task->recurrence_anchor_date ?? $task->due_date)->format('Y-m-d').' '.($task->due_time ?: '09:00:00'), $task->timezone);
        $threshold = $now->max(CarbonImmutable::parse($task->due_date->format('Y-m-d').' '.($task->due_time ?: '09:00:00'), $task->timezone));
        $index = 1;
        do {
            $nextDate = match ($task->recurrence_interval) {
                'daily' => $base->addDays($index),
                'weekly' => $base->addWeeks($index),
                'monthly' => $base->addMonthsNoOverflow($index),
                'yearly' => $base->addYearsNoOverflow($index),
            };
            $index++;
        } while ($task->recurrence_basis === 'schedule' && $nextDate->lessThanOrEqualTo($threshold));

        $next = $task->replicate(['reminded_at', 'remind_at', 'completed_at', 'archived_at', 'archive_restored_at', 'list_position', 'kanban_position']);
        $next->status = 'pending';
        $next->previous_task_id = $task->id;
        $next->due_date = Carbon::instance($nextDate)->startOfDay();
        $next->remind_at = $next->reminder_minutes !== null
            ? CarbonImmutable::parse($nextDate->toDateString().' '.($next->due_time ?: '09:00:00'), $next->timezone)->subMinutes($next->reminder_minutes)->utc()
            : null;
        $next->save();
        $next->tags()->attach($task->tags()->pluck('tags.id'));
        $next->articles()->attach($task->articles()->pluck('articles.id'));
        $days = (int) $task->due_date->copy()->startOfDay()->diffInDays($next->due_date);
        $this->subtasks->copy($task, $next, $days);
    }
}
