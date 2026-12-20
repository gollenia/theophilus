<?php

namespace App\Http\Controllers;

use App\Models\Task;
use App\Models\TaskAttachment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class TaskAttachmentController extends Controller
{
    public function store(Request $request, Task $task): JsonResponse
    {
        abort_unless($task->user_id === $request->user()->id, 404);
        $data = $request->validate(['file' => ['required', 'file', 'max:51200']]);
        $file = $data['file'];
        $path = $file->store('task-attachments', 'local');
        abort_if($path === false, 500);
        try {
            $attachment = $task->attachments()->create(['path' => $path, 'original_name' => $file->getClientOriginalName(), 'mime_type' => $file->getMimeType(), 'size' => $file->getSize()]);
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
        $this->deleteUnreferencedFiles([$path]);
    }

    /** @param array<int, string> $paths */
    public function deleteUnreferencedFiles(array $paths): void
    {
        foreach (array_chunk(array_unique($paths), 500) as $batch) {
            $referenced = TaskAttachment::query()->whereIn('path', $batch)->pluck('path')->all();
            $unused = array_diff($batch, $referenced);
            if ($unused) {
                Storage::disk('local')->delete(array_values($unused));
            }
        }
    }

    private function authorizeAttachment(Request $request, Task $task, TaskAttachment $attachment): void
    {
        abort_unless($task->user_id === $request->user()->id && $attachment->task_id === $task->id, 404);
    }
}
