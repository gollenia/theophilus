<?php

namespace App\Services;

use App\Models\Task;
use App\Models\TaskAttachment;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class TaskArchive
{
    /** @return Builder<Task> */
    public function tasks(User $owner, bool $archived): Builder
    {
        $days = $owner->task_archive_days;
        $query = Task::query()->where('user_id', $owner->id);
        $condition = function (Builder $tasks) use ($days): void {
            $tasks->where('status', 'completed')->where(function (Builder $dates) use ($days): void {
                $dates->whereNotNull('archived_at');
                if ($days > 0) {
                    // Older tasks may predate completion tracking. Ignore unknown dates.
                    $dates->orWhere(function (Builder $automatic) use ($days): void {
                        $automatic->whereRaw('coalesce(archive_restored_at, completed_at, updated_at, created_at) is not null')
                            ->whereRaw('coalesce(archive_restored_at, completed_at, updated_at, created_at) <= ?', [now()->subDays($days)]);
                    });
                }
            });
        };

        return $archived ? $query->where($condition) : $query->whereNot($condition);
    }

    public function clear(User $owner, TaskFiles $files): void
    {
        DB::transaction(function () use ($owner, $files): void {
            $this->tasks($owner, true)->lockForUpdate()->select('id')->chunkById(500, function ($tasks) use ($files): void {
                $ids = $tasks->modelKeys();
                $paths = TaskAttachment::query()->whereIn('task_id', $ids)->pluck('path')->all();
                Task::query()->whereKey($ids)->delete();
                $files->cleanupAfterCommit($paths);
            });
        });
    }
}
