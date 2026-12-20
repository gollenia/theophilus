<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Models\Task;
use App\Models\TaskTag;
use App\Models\User;
use App\Services\TaskOrdering;
use App\Services\TaskService;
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
    public function page(Request $request): Response
    {
        return Inertia::render('tasks/index', [
            'workspaces' => $request->user()->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'color']),
        ]);
    }

    private function owner(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }

    /** @param Builder<Article> $articles */
    private function accessibleArticles(Builder $articles, User $user): void
    {
        $articles->where(function (Builder $query) use ($user): void {
            $query->whereIn('workspace_id', $user->workspaces()->select('workspaces.id'))
                ->orWhereHas('shares', fn (Builder $shares) => $shares->where('recipient_user_id', $user->id)->whereNotNull('accepted_at'));
        });
    }

    public function search(Request $request): JsonResponse
    {
        $data = $request->validate(['q' => ['required', 'string', 'max:100']]);
        $query = Article::query()->where('is_template', false);
        $this->accessibleArticles($query, $this->owner($request));

        return response()->json(['data' => $query->whereLike('title', '%'.addcslashes($data['q'], '%_\\').'%')
            ->orderBy('title')->limit(30)->with('workspace:id,name,slug')->get(['id', 'title', 'workspace_id', 'collection_id'])]);
    }

    public function index(Request $request): JsonResponse
    {
        $data = $request->validate(['filter' => ['nullable', Rule::in(['all', 'open', 'today', 'planned', 'completed'])], 'general' => ['boolean'], 'workspace_id' => ['nullable', 'integer'], 'timezone' => ['sometimes', 'timezone']]);
        $query = Task::query()->where('user_id', $request->user()->id);
        if (isset($data['workspace_id'])) {
            $query->where('workspace_id', $data['workspace_id']);
        }
        if ($request->boolean('general')) {
            $query->whereNull('workspace_id');
        }
        match ($data['filter'] ?? 'all') {
            'open' => $query->where('status', '!=', 'completed'),
            'completed' => $query->where('status', 'completed'),
            'today' => $query->where('status', '!=', 'completed')->where('due_date', '<=', CarbonImmutable::now($data['timezone'] ?? 'UTC')->toDateString()),
            'planned' => $query->where('status', '!=', 'completed')->whereNotNull('due_date'),
            default => null,
        };

        return response()->json([
            'sorting' => [
                'list' => $request->user()->task_list_sort ?? 'due',
                'kanban' => $request->user()->task_kanban_sort ?? 'due',
            ],
            'data' => $query->with($this->relations($this->owner($request)))->orderBy('id')->get()
                ->map(fn (Task $task) => $this->present($request, $task)),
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

        return response()->json(['data' => $this->present($request, $task)]);
    }

    public function store(Request $request, TaskService $service): JsonResponse
    {
        $data = $this->validateTask($request);
        $task = DB::transaction(function () use ($request, $data, $service): Task {
            $task = Task::query()->create(['user_id' => $request->user()->id, 'title' => $data['title']]);
            $this->saveRelations($task, $data);

            return $service->update($task, $this->attributes($data));
        });

        return response()->json(['data' => $this->present($request, $task)], 201);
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

            return [$service->update($task, $this->attributes($data)), $positions];
        });

        $next = $task->status === 'completed' && $task->recurrence_interval
            ? Task::query()->where('user_id', $task->user_id)->where('previous_task_id', $task->id)->first() : null;

        return response()->json([
            'data' => $this->present($request, $task),
            'positions' => $positions,
            'next' => $next ? $this->present($request, $next) : null,
        ]);
    }

    public function destroy(Request $request, Task $task): JsonResponse
    {
        $this->authorizeOwner($request, $task);
        $paths = DB::transaction(function () use ($task): array {
            $task = Task::query()->whereKey($task->id)->lockForUpdate()->firstOrFail();
            $paths = $task->attachments()->pluck('path')->all();
            $task->delete();

            return $paths;
        });
        app(TaskAttachmentController::class)->deleteUnreferencedFiles($paths);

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
            'subtasks' => ['sometimes', 'array', 'max:100'],
            'subtasks.*' => ['required', 'array:title,completed'],
            'subtasks.*.title' => ['required', 'string', 'max:255'],
            'subtasks.*.completed' => ['required', 'boolean'],
        ]);
        if (! empty($data['tag_ids']) && TaskTag::query()->where('user_id', $request->user()->id)
            ->whereKey($data['tag_ids'])->count() !== count($data['tag_ids'])) {
            throw ValidationException::withMessages(['tag_ids' => 'Ungültige Tags.']);
        }
        $date = array_key_exists('due_date', $data) ? $data['due_date'] : $task?->due_date?->format('Y-m-d');
        $time = array_key_exists('due_time', $data) ? $data['due_time'] : $task?->due_time;
        $reminder = array_key_exists('reminder_minutes', $data) ? $data['reminder_minutes'] : $task?->reminder_minutes;
        $interval = array_key_exists('recurrence_interval', $data) ? $data['recurrence_interval'] : $task?->recurrence_interval;
        $basis = array_key_exists('recurrence_basis', $data) ? $data['recurrence_basis'] : $task?->recurrence_basis;
        if ((! $date && ($time || $reminder !== null || $interval)) || (bool) $interval !== (bool) $basis) {
            throw ValidationException::withMessages(['due_date' => 'Zieldatum und Wiederholungseinstellungen sind unvollständig.']);
        }
        if (! empty($data['article_ids'])) {
            $articles = Article::query()->whereKey($data['article_ids']);
            $this->accessibleArticles($articles, $this->owner($request));
            if ($articles->count() !== count($data['article_ids'])) {
                throw ValidationException::withMessages(['article_ids' => 'Eine Seite ist nicht verfügbar.']);
            }
        }

        return $data;
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function attributes(array $data): array
    {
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
            $task->subtasks()->delete();
            foreach ($data['subtasks'] as $position => $subtask) {
                $task->subtasks()->create([...$subtask, 'position' => $position]);
            }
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

    /** @return array<int|string, string|\Closure> */
    private function relations(User $user): array
    {
        return ['subtasks', 'tags', 'attachments', 'articles' => function ($relation) use ($user): void {
            $this->accessibleArticles($relation->getQuery(), $user);
            $relation->select(['articles.id', 'title', 'workspace_id', 'collection_id'])->with('workspace:id,name,slug');
        }];
    }

    /** @return array<string, mixed> */
    private function present(Request $request, Task $task): array
    {
        return $task->loadMissing($this->relations($this->owner($request)))->toArray();
    }
}
