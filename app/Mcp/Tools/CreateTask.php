<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use App\Models\Task;
use App\Services\TaskService;
use App\Services\TaskSubtaskService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\DB;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsDestructive;
use Laravel\Mcp\Server\Tools\Annotations\IsOpenWorld;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('create_task')]
#[Description('Immediately create a personal task. Supply subtask titles to create a project. No inbox approval.')]
#[IsReadOnly(false)]
#[IsDestructive(false)]
#[IsOpenWorld(false)]
class CreateTask extends Tool
{
    public function handle(Request $request, Access $access, TaskService $tasks, TaskSubtaskService $subtasks): Response
    {
        $user = $access->user($request);
        if (! $user?->mcp_tasks_create) {
            return Response::error('Access denied. Check personal permissions in Settings > MCP.');
        }
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['sometimes', 'string', 'max:20000'],
            'due_date' => ['required_with:due_time', 'date_format:Y-m-d'],
            'due_time' => ['sometimes', 'date_format:H:i'],
            'timezone' => ['sometimes', 'timezone'],
            'subtasks' => ['sometimes', 'array', 'list', 'max:100'],
            'subtasks.*' => ['required', 'string', 'max:255'],
        ]);
        $items = array_values($data['subtasks'] ?? []);
        unset($data['subtasks']);
        $data['title'] = trim($data['title']);

        $task = DB::transaction(function () use ($user, $data, $items, $tasks, $subtasks): Task {
            $task = Task::query()->create(['user_id' => $user->id, 'title' => $data['title'], 'status' => 'pending']);
            if ($items) {
                $subtasks->syncChecklist($task, array_map(fn (string $title): array => ['title' => trim($title), 'completed' => false], $items));
            }

            return $tasks->update($task, $data);
        });

        return Response::json(['task_id' => $task->id, 'title' => $task->title, 'subtask_count' => count($items), 'status' => 'created']);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'title' => $schema->string()->max(255)->required(),
            'description' => $schema->string()->max(20000),
            'due_date' => $schema->string()->description('YYYY-MM-DD, required with due_time.'),
            'due_time' => $schema->string()->description('HH:mm in the specified timezone.'),
            'timezone' => $schema->string()->description('IANA time zone, defaults to UTC.'),
            'subtasks' => $schema->array()->items($schema->string()->max(255))->max(100)->description('Ordered checklist of subtask titles.'),
        ];
    }
}
