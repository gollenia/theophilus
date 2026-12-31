<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use App\Models\Task;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsOpenWorld;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('read_task')]
#[Description('Read one personal task or project, including its checklist.')]
#[IsReadOnly]
#[IsOpenWorld(false)]
class ReadTask extends Tool
{
    public function handle(Request $request, Access $access): Response
    {
        $user = $access->user($request);
        if (! $user?->mcp_tasks_read) {
            return Response::error('Access denied. Check personal permissions in Settings > MCP.');
        }
        $data = $request->validate(['task_id' => ['required', 'integer', 'min:1']]);
        $task = Task::query()->where('user_id', $user->id)->find((int) $data['task_id']);
        if (! $task) {
            return Response::error('Task not found.');
        }

        return Response::json([
            ...$task->only(['id', 'title', 'description', 'status', 'due_time', 'timezone', 'archived_at']),
            'due_date' => $task->due_date?->format('Y-m-d'),
            'subtasks' => $task->subtasks()->get(['id', 'title', 'completed', 'progress', 'start_date', 'due_date']),
        ]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'task_id' => $schema->integer()->min(1)->required(),
        ];
    }
}
