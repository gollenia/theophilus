<?php

namespace App\Http\Controllers;

use App\Models\Task;
use App\Models\TaskAttachment;
use App\Services\TaskFiles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class TaskAttachmentController extends Controller
{
    public function __construct(private TaskFiles $files) {}

    public function store(Request $request, Task $task): JsonResponse
    {
        abort_unless($task->user_id === $request->user()->id, 404);
        $data = $request->validate(['subtask_id' => ['sometimes', 'integer'], 'file' => ['required', 'file', 'max:51200']]);
        $file = $data['file'];
        $path = $file->store('task-attachments', 'local');
        abort_if($path === false, 500);
        try {
            $attachment = DB::transaction(function () use ($task, $data, $file, $path): TaskAttachment {
                Task::query()->whereKey($task->id)->lockForUpdate()->firstOrFail();
                $subtaskId = isset($data['subtask_id']) ? $task->subtasks()->findOrFail((int) $data['subtask_id'])->id : null;

                return $task->allAttachments()->create([
                    'subtask_id' => $subtaskId, 'path' => $path,
                    'original_name' => $file->getClientOriginalName(),
                    'mime_type' => $file->getMimeType(), 'size' => $file->getSize(),
                ]);
            });
        } catch (\Throwable $exception) {
            Storage::disk('local')->delete($path);
            throw $exception;
        }

        return response()->json(['data' => $attachment], 201);
    }

    public function show(Request $request, Task $task, TaskAttachment $attachment): StreamedResponse
    {
        $this->authorizeAttachment($request, $task, $attachment);

        return Storage::disk('local')->download($attachment->path, $attachment->original_name);
    }

    public function destroy(Request $request, Task $task, TaskAttachment $attachment): JsonResponse
    {
        $this->authorizeAttachment($request, $task, $attachment);
        $this->deleteAttachment($attachment);

        return response()->json(null, 204);
    }

    public function deleteAttachment(TaskAttachment $attachment): void
    {
        $path = $attachment->path;
        DB::transaction(function () use ($attachment): void {
            Task::query()->whereKey($attachment->task_id)->lockForUpdate()->firstOrFail();
            TaskAttachment::query()->whereKey($attachment->id)->delete();
        });
        $this->files->cleanupAfterCommit([$path]);
    }

    private function authorizeAttachment(Request $request, Task $task, TaskAttachment $attachment): void
    {
        abort_unless($task->user_id === $request->user()->id && $attachment->task_id === $task->id, 404);
    }
}
