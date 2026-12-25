<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Models\Task;
use App\Models\TaskTag;
use App\Models\User;
use App\Services\TaskArchive;
use App\Services\TaskFiles;
use App\Services\TaskOrdering;
use App\Services\TaskPresentation;
use App\Services\TaskService;
use App\Services\TaskSubtaskService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class TaskController extends Controller
{
    public function __construct(private TaskPresentation $view, private TaskFiles $files, private TaskSubtaskService $subtasks) {}

    public function page(Request $request): Response
    {
        return Inertia::render('tasks/index', [
            'workspaces' => $request->user()->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'color']),
        ]);
    }

    public function project(Request $request, Task $task): Response
    {
        $this->authorizeOwner($request, $task);

        return Inertia::render('tasks/project', [
            'projectId' => $task->id,
            'workspaces' => $this->owner($request)->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'color']),
        ]);
    }

    private function owner(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }

    public function search(Request $request): JsonResponse
    {
        $data = $request->validate(['q' => ['required', 'string', 'max:100']]);
        $query = Article::query()->where('is_template', false);
        $this->view->accessibleArticles($query, $this->owner($request));

        return response()->json(['data' => $query->whereLike('title', '%'.addcslashes($data['q'], '%_\\').'%')
            ->orderBy('title')->limit(30)->with('workspace:id,name,slug')->get(['id', 'title', 'workspace_id', 'collection_id'])]);
    }

    public function index(Request $request, TaskArchive $archive): JsonResponse
    {
        $data = $request->validate([
            'filter' => ['nullable', Rule::in(['all', 'open', 'today', 'planned', 'completed', 'projects', 'archive'])],
            'general' => ['boolean'],
            'workspace_id' => ['nullable', 'integer'],
            'timezone' => ['sometimes', 'timezone'],
            'view' => ['sometimes', Rule::in(['list', 'kanban'])],
            'page' => ['sometimes', 'integer', 'min:1'],
            'tag' => ['nullable', 'integer'],
            'q' => ['nullable', 'string', 'max:255'],
        ]);
        $archived = ($data['filter'] ?? 'all') === 'archive';
        // Embedded project blocks still reference finished projects after archival.
        $query = ($data['filter'] ?? null) === 'projects'
            ? Task::query()->where('user_id', $this->owner($request)->id)
            : $archive->tasks($this->owner($request), $archived);
        $applyFilters = function (Builder $query) use ($data, $request, $archived): void {
            if (isset($data['workspace_id'])) {
                $query->where('workspace_id', $data['workspace_id']);
            }
            if ($request->boolean('general')) {
                $query->whereNull('workspace_id');
            }
            if (! $archived) {
                return;
            }
            if (isset($data['tag'])) {
                $query->whereHas('tags', fn ($tags) => $tags->whereKey($data['tag']));
            }
            if (isset($data['q'])) {
                $pattern = '%'.addcslashes($data['q'], '%_\\').'%';
                $query->where(fn ($tasks) => $tasks->whereLike('title', $pattern)
                    ->orWhereLike('description', $pattern)
                    ->orWhereHas('subtasks', fn ($items) => $items->whereLike('title', $pattern))
                    ->orWhereHas('tags', fn ($tags) => $tags->whereLike('name', $pattern)));
            }
        };
        $applyFilters($query);
        match ($data['filter'] ?? 'all') {
            'projects' => $query->whereHas('subtasks'),
            'open' => $query->where('status', '!=', 'completed'),
            'completed' => $query->where('status', 'completed'),
            'today' => $query->where('status', '!=', 'completed')->where('due_date', '<=', CarbonImmutable::now($data['timezone'] ?? 'UTC')->toDateString()),
            'planned' => $query->where('status', '!=', 'completed')->whereNotNull('due_date'),
            default => null,
        };

        $query->with($this->view->relations($this->owner($request), false));
        if ($archived) {
            $active = $archive->tasks($this->owner($request), false);
            $applyFilters($active);
            $today = CarbonImmutable::now($data['timezone'] ?? 'UTC')->toDateString();
            $visible = "status != 'completed'";
            $bindings = [];
            if (($data['view'] ?? 'list') === 'kanban') {
                $visible = "($visible or completed_at is null or completed_at > ?)";
                $bindings[] = now()->subDays(7);
            }
            $totals = $active->toBase()
                ->selectRaw("count(case when $visible then 1 end) as visible_count", $bindings)
                ->selectRaw("count(case when $visible and due_date <= ? then 1 end) as today_count", [...$bindings, $today])
                ->selectRaw("count(case when $visible and due_date is not null then 1 end) as planned_count", $bindings)
                ->selectRaw("count(case when status = 'completed' then 1 end) as completed_count")
                ->first();
            $page = $query->orderByDesc('completed_at')->orderByDesc('id')->paginate(30);

            return response()->json([
                'counts' => [
                    'all' => (int) $totals->visible_count,
                    'today' => (int) $totals->today_count,
                    'planned' => (int) $totals->planned_count,
                    'completed' => (int) $totals->completed_count,
                    'archive' => $page->total(),
                ],
                'has_more' => $page->hasMorePages(),
                'data' => $page->getCollection()->map(fn (Task $task) => $this->view->present($this->owner($request), $task, false)),
            ]);
        }

        return response()->json([
            'sorting' => [
                'list' => $request->user()->task_list_sort ?? 'due',
                'kanban' => $request->user()->task_kanban_sort ?? 'due',
            ],
            'data' => $query->orderBy('id')->get()
                ->map(fn (Task $task) => $this->view->present($this->owner($request), $task, false)),
        ]);
    }

    public function sorting(Request $request): JsonResponse
    {
        $data = $request->validate([
            'view' => ['required', Rule::in(['list', 'kanban'])],
            'sort' => ['required', Rule::in(['manual', 'due', 'created', 'title', 'completed'])],
        ]);
        $request->user()->forceFill(['task_'.$data['view'].'_sort' => $data['sort']])->save();

        return response()->json($data);
    }

    public function show(Request $request, Task $task): JsonResponse
    {
        $this->authorizeOwner($request, $task);

        return response()->json(['data' => $this->view->present($this->owner($request), $task)]);
    }

    public function store(Request $request, TaskService $service): JsonResponse
    {
        $data = $this->validateTask($request);
        $task = DB::transaction(function () use ($request, $data, $service): Task {
            $task = Task::query()->create(['user_id' => $request->user()->id, 'title' => $data['title'], 'status' => 'pending']);
            $this->saveRelations($task, $data);

            return $service->update($task, $this->attributes($task, $data));
        });

        return response()->json($this->view->result($this->owner($request), $task), 201);
    }

    public function update(Request $request, Task $task, TaskService $service): JsonResponse
    {
        $this->authorizeOwner($request, $task);
        $order = $request->validate([
            'order' => ['sometimes', 'required', 'array:view,ids'],
            'order.view' => ['required_with:order', Rule::in(['list', 'kanban'])],
            'order.ids' => ['required_with:order', 'list', 'array', 'min:2', 'max:10000'],
            'order.ids.*' => ['integer:strict', 'distinct'],
        ])['order'] ?? null;
        [$task, $positions] = DB::transaction(function () use ($request, $task, $service, $order): array {
            $positions = $order ? TaskOrdering::reorder($task, $order['view'], $order['ids']) : [];
            $task = Task::query()->whereKey($task->id)->lockForUpdate()->firstOrFail();
            $data = $this->validateTask($request, $task);
            if ($data === []) {
                return [$task, $positions];
            }
            $this->saveRelations($task, $data);

            return [$service->update($task, $this->attributes($task, $data)), $positions];
        });

        return response()->json([...$this->view->result($this->owner($request), $task), 'positions' => $positions]);
    }

    public function destroy(Request $request, Task $task): JsonResponse
    {
        $this->authorizeOwner($request, $task);
        $paths = DB::transaction(function () use ($task): array {
            $task = Task::query()->whereKey($task->id)->lockForUpdate()->firstOrFail();
            $paths = $task->allAttachments()->pluck('path')->all();
            $task->delete();

            return $paths;
        });
        $this->files->cleanupAfterCommit($paths);

        return response()->json(null, 204);
    }

    private function authorizeOwner(Request $request, Task $task): void
    {
        abort_unless($task->user_id === $request->user()->id, 404);
    }

    /** @return array<string, mixed> */
    private function validateTask(Request $request, ?Task $task = null): array
    {
        $data = $request->validate([
            'title' => [$task ? 'sometimes' : 'required', 'string', 'max:255'],
            'description' => ['sometimes', 'nullable', 'string', 'max:20000'],
            'status' => ['sometimes', Rule::in(['pending', 'in_progress', 'completed'])],
            'workspace_id' => ['sometimes', 'nullable', 'integer', Rule::exists('workspace_user', 'workspace_id')->where('user_id', $request->user()->id)],
            'due_date' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'due_time' => ['sometimes', 'nullable', 'date_format:H:i'],
            'timezone' => ['sometimes', 'timezone'],
            'reminder_minutes' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:525600'],
            'recurrence_interval' => ['sometimes', 'nullable', Rule::in(['daily', 'weekly', 'monthly', 'yearly'])],
            'recurrence_basis' => ['sometimes', 'nullable', Rule::in(['schedule', 'completion'])],
            'tag_ids' => ['sometimes', 'array', 'max:100'],
            'tag_ids.*' => ['integer', 'distinct'],
            'article_ids' => ['sometimes', 'array', 'max:100'],
            'article_ids.*' => ['integer', 'distinct'],
            'subtasks' => ['sometimes', 'list', 'array', 'max:100'],
            'subtasks.*' => ['required', 'array:id,title,completed'],
            'subtasks.*.id' => ['sometimes', 'integer:strict', 'distinct'],
            'subtasks.*.title' => ['required', 'string', 'max:255'],
            'subtasks.*.completed' => ['required', 'boolean'],
        ]);
        if (! empty($data['tag_ids']) && TaskTag::query()->where('user_id', $request->user()->id)
            ->whereKey($data['tag_ids'])->count() !== count($data['tag_ids'])) {
            throw ValidationException::withMessages(['tag_ids' => __('planning.tags')]);
        }
        $date = array_key_exists('due_date', $data) ? $data['due_date'] : $task?->due_date?->format('Y-m-d');
        $time = array_key_exists('due_time', $data) ? $data['due_time'] : $task?->due_time;
        $reminder = array_key_exists('reminder_minutes', $data) ? $data['reminder_minutes'] : $task?->reminder_minutes;
        $interval = array_key_exists('recurrence_interval', $data) ? $data['recurrence_interval'] : $task?->recurrence_interval;
        $basis = array_key_exists('recurrence_basis', $data) ? $data['recurrence_basis'] : $task?->recurrence_basis;
        if ((! $date && ($time || $reminder !== null || $interval)) || (bool) $interval !== (bool) $basis) {
            throw ValidationException::withMessages(['due_date' => __('planning.schedule')]);
        }
        if (! empty($data['article_ids'])) {
            $articles = Article::query()->whereKey($data['article_ids']);
            $this->view->accessibleArticles($articles, $this->owner($request));
            if ($articles->count() !== count($data['article_ids'])) {
                throw ValidationException::withMessages(['article_ids' => __('planning.page_missing')]);
            }
        }

        return $data;
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function attributes(Task $task, array $data): array
    {
        if (! empty($data['subtasks']) && ($data['status'] ?? null) !== 'completed') {
            $status = $this->subtasks->status($task);
            if ($status !== $task->status) {
                $data['status'] = $status;
            }
        }

        return array_diff_key($data, array_flip(['tag_ids', 'article_ids', 'subtasks']));
    }

    /** @param array<string, mixed> $data */
    private function saveRelations(Task $task, array $data): void
    {
        if (array_key_exists('tag_ids', $data)) {
            $this->syncLinks($task->tags(), $data['tag_ids']);
        }
        if (array_key_exists('article_ids', $data)) {
            $this->syncLinks($task->articles(), $data['article_ids']);
        }
        if (array_key_exists('subtasks', $data)) {
            $this->subtasks->syncChecklist($task, $data['subtasks']);
        }
    }

    /**
     * @template TRelated of \Illuminate\Database\Eloquent\Model
     *
     * @param  BelongsToMany<TRelated, Task>  $relation
     * @param  array<int, int|string>  $ids
     */
    private function syncLinks(BelongsToMany $relation, array $ids): void
    {
        $current = $relation->allRelatedIds()->all();
        $relation->detach(array_diff($current, $ids));
        $relation->attach(array_diff($ids, $current));
    }
}
