<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use App\Models\Task;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Database\Eloquent\Builder;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsOpenWorld;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('list_tasks')]
#[Description('List or search personal tasks and projects, excluding archived tasks by default. Returns up to 50 results per page.')]
#[IsReadOnly]
#[IsOpenWorld(false)]
class ListTasks extends Tool
{
    public function handle(Request $request, Access $access): Response
    {
        $user = $access->user($request);
        if (! $user?->mcp_tasks_read) {
            return Response::error('Access denied. Check personal permissions in Settings > MCP.');
        }
        $data = $request->validate([
            'query' => ['sometimes', 'string', 'max:255'],
            'page' => ['sometimes', 'integer', 'min:1', 'max:10000'],
            'filter' => ['sometimes', 'in:all,open,completed,projects,archive'],
            'due_from' => ['sometimes', 'date_format:Y-m-d'],
            'due_until' => ['sometimes', 'date_format:Y-m-d'],
        ]);
        $page = (int) ($data['page'] ?? 1);
        $query = Task::query()->where('user_id', $user->id);
        $term = trim($data['query'] ?? '');
        if ($term !== '') {
            $pattern = '%'.$term.'%';
            $query->where(function (Builder $search) use ($pattern): void {
                $search->whereLike('title', $pattern)->orWhereLike('description', $pattern)
                    ->orWhereHas('subtasks', fn (Builder $items) => $items->whereLike('title', $pattern));
            });
        }
        $filter = $data['filter'] ?? 'all';
        if ($filter === 'archive') {
            $query->whereNotNull('archived_at');
        } else {
            $query->whereNull('archived_at');
            match ($filter) {
                'open' => $query->where('status', '!=', 'completed'),
                'completed' => $query->where('status', 'completed'),
                'projects' => $query->has('subtasks'),
                default => null,
            };
        }
        if (isset($data['due_from'])) {
            $query->where('due_date', '>=', $data['due_from']);
        }
        if (isset($data['due_until'])) {
            $query->where('due_date', '<=', $data['due_until']);
        }
        $query->select(['id', 'title', 'status', 'due_date', 'due_time', 'timezone'])->withCount('subtasks');
        $rows = $query->latest('updated_at')->orderByDesc('id')->simplePaginate(50, ['*'], 'page', $page);

        return Response::json(['tasks' => $rows->items(), 'next_page' => $rows->hasMorePages() ? $page + 1 : null]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'query' => $schema->string()->max(255)->description('Search titles, descriptions and subtask titles.'),
            'page' => $schema->integer()->min(1)->max(10000)->default(1),
            'filter' => $schema->string()->enum(['all', 'open', 'completed', 'projects', 'archive'])->default('all'),
            'due_from' => $schema->string()->description('Inclusive YYYY-MM-DD.'),
            'due_until' => $schema->string()->description('Inclusive YYYY-MM-DD.'),
        ];
    }
}
