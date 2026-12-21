<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Models\Task;
use App\Models\TaskSubtask;
use App\Models\User;
use App\Services\TaskPresentation;
use App\Services\TaskService;
use App\Services\TaskSubtaskService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class TaskSubtaskController extends Controller
{
    public function __construct(
        private TaskSubtaskService $subtasks,
        private TaskService $tasks,
        private TaskPresentation $view,
    ) {}

    public function store(Request $request, Task $task): JsonResponse
    {
        return $this->change($request, $task);
    }

    public function update(Request $request, Task $task, TaskSubtask $subtask): JsonResponse
    {
        return $this->change($request, $task, $subtask);
    }

    public function destroy(Request $request, Task $task, TaskSubtask $subtask): JsonResponse
    {
        return $this->change($request, $task, $subtask, true);
    }

    private function change(Request $request, Task $task, ?TaskSubtask $subtask = null, bool $delete = false): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User && $task->user_id === $user->id, 404);
        $data = $delete ? [] : $request->validate([
            'title' => [$subtask ? 'sometimes' : 'required', 'string', 'min:1', 'max:255'],
            'color' => ['nullable', Rule::in(['red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose'])],
            'start_date' => ['nullable', 'date_format:Y-m-d'],
            'due_date' => ['nullable', 'date_format:Y-m-d'],
            'estimated_minutes' => ['nullable', 'integer', 'min:0', 'max:2147483647'],
            'article_id' => ['nullable', 'integer'],
            'status' => ['in:pending,in_progress,completed'],
            'order_ids' => ['array', 'list', 'min:1', 'max:100'],
            'order_ids.*' => ['integer:strict', 'distinct'],
            'completed' => ['boolean'],
            'progress' => ['integer', 'between:0,100'],
            'dependency_ids' => ['array', 'list', 'max:99'],
            'dependency_ids.*' => ['integer:strict', 'distinct'],
        ]);
        if (isset($data['article_id'])) {
            $articles = Article::query()->whereKey($data['article_id'])->where('is_template', false);
            $this->view->accessibleArticles($articles, $user);
            if (! $articles->exists()) {
                throw ValidationException::withMessages(['article_id' => 'Eine Seite ist nicht verfügbar.']);
            }
        }

        return DB::transaction(function () use ($task, $subtask, $user, $data, $delete): JsonResponse {
            $locked = Task::query()->whereKey($task->id)->lockForUpdate()->firstOrFail();
            $item = $subtask ? $locked->subtasks()->findOrFail($subtask->id) : new TaskSubtask;
            if ($delete) {
                $this->subtasks->remove($locked, [$item->id]);
            } else {
                if (! $subtask) {
                    if ($locked->subtasks()->count() >= 100) {
                        throw ValidationException::withMessages(['subtasks' => 'Maximal 100 Unteraufgaben möglich.']);
                    }
                    $data['position'] = ($locked->subtasks()->max('position') ?? -1) + 1;
                }
                $this->subtasks->save($locked, $item, $data);
                if (isset($data['order_ids'])) {
                    $this->subtasks->reorder($locked, $data['order_ids']);
                }
            }
            $checkStatus = $delete || ! $subtask || $item->wasChanged('completed');
            $updated = $checkStatus
                ? $this->tasks->update($locked, ['status' => $this->subtasks->status($locked)])
                : $locked;

            return response()->json([
                ...$this->view->result($user, $updated),
                'subtask_id' => $item->id,
            ], $subtask ? 200 : 201);
        });
    }
}
