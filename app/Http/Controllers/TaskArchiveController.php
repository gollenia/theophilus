<?php

namespace App\Http\Controllers;

use App\Models\Task;
use App\Models\User;
use App\Services\TaskArchive;
use App\Services\TaskFiles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TaskArchiveController extends Controller
{
    private function owner(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }

    public function preferences(Request $request): JsonResponse
    {
        $data = $request->validate(['task_archive_days' => ['required', 'integer', Rule::in([0, 7, 14, 30, 90])]]);
        $this->owner($request)->forceFill($data)->save();

        return response()->json(null, 204);
    }

    public function update(Request $request, Task $task): JsonResponse
    {
        abort_unless($task->user_id === $this->owner($request)->id, 404);
        $archive = $request->validate(['archived' => ['required', 'boolean']])['archived'];
        DB::transaction(function () use ($task, $archive): void {
            $locked = Task::query()->whereKey($task->id)->lockForUpdate()->firstOrFail();
            abort_unless($locked->status === 'completed', 409, __('planning.archive_completed_only'));
            $locked->update(['archived_at' => $archive ? now() : null, 'archive_restored_at' => $archive ? null : now()]);
        });

        return response()->json(null, 204);
    }

    public function clear(Request $request, TaskArchive $archive, TaskFiles $files): JsonResponse
    {
        $request->validate(['confirmed' => ['required', 'accepted']]);
        $archive->clear($this->owner($request), $files);

        return response()->json(null, 204);
    }
}
