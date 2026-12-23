<?php

namespace App\Http\Controllers;

use App\Actions\DocumentTags;
use App\Events\DocumentUpdated;
use App\Mcp\Support\NativePlateBlocks;
use App\Models\Article;
use App\Models\ArticleShare;
use App\Models\InboxItem;
use App\Models\NavigationNode;
use App\Models\Task;
use App\Models\User;
use App\Models\Workspace;
use App\Services\ArticleReminders;
use App\Services\AudioBlockReferences;
use App\Services\TaskService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;

class InboxController extends Controller
{
    private function recipient(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }

    public function preview(Request $request): JsonResponse
    {
        $items = $this->items($this->recipient($request), 3)
            ->map(fn (array $item) => Arr::only($item, ['id', 'type', 'title', 'read_at']));

        return response()->json(['items' => $items])->header('Cache-Control', 'private, no-store');
    }

    /** @return Collection<int, covariant array<string, mixed>> */
    private function items(User $user, ?int $limit = null): Collection
    {
        $items = InboxItem::query()->where('recipient_id', $user->id)
            ->with(['workspace:id,name,slug', 'article:id,workspace_id,title,is_template,collection_id', 'actor:id,name'])
            ->latest('id')
            ->when($limit !== null, fn ($query) => $query->limit($limit))
            ->get(['id', 'recipient_id', 'actor_id', 'workspace_id', 'article_id', 'type', 'title', 'payload', 'read_at', 'flagged', 'created_at']);
        if ($items->isEmpty()) {
            return collect();
        }
        $roles = $user->workspaces()->pluck('workspace_user.role', 'workspaces.id');
        $shares = ArticleShare::query()->where('recipient_user_id', $user->id)->whereNotNull('accepted_at')
            ->whereIn('article_id', $items->pluck('article_id')->filter()->unique())->get(['article_id', 'permission'])->groupBy('article_id');
        $taskIds = $items->where('type', 'task_reminder')->pluck('payload.task_id')->filter()->unique();
        $availableTasks = Task::query()->where('user_id', $user->id)->whereIn('id', $taskIds)->pluck('status', 'id');
        $present = function (InboxItem $item) use ($roles, $shares, $availableTasks): array {
            $memberRole = $roles->get($item->workspace_id);
            $articleShares = $shares->get($item->article_id, collect());
            $canViewArticle = $item->article !== null && ($memberRole !== null || $articleShares->isNotEmpty());
            $available = match ($item->type) {
                'workspace_shared' => $memberRole !== null,
                'article_reminder' => $canViewArticle && $item->article->workspace_id === $item->workspace_id,
                'article_shared', 'mcp_edit' => $canViewArticle,
                'mcp_create' => in_array($memberRole, ['owner', 'editor'], true),
                'personal_notification' => $item->workspace_id === null,
                'task_reminder' => $item->workspace_id === null && $availableTasks->has($item->payload['task_id'] ?? null),
                default => false,
            };
            $canApprove = $available && match ($item->type) {
                'mcp_create' => in_array($memberRole, ['owner', 'editor'], true),
                'mcp_edit' => $item->article !== null && (in_array($memberRole, ['owner', 'editor'], true) || $articleShares->contains('permission', 'edit')),
                default => false,
            };

            return [
                'id' => $item->id, 'type' => $item->type, 'read_at' => $item->read_at?->toJSON(),
                'created_at' => $item->created_at?->toJSON(), 'actor' => $item->actor?->name,
                'flagged' => $item->flagged,
                'can_reschedule' => $available && match ($item->type) {
                    'article_reminder' => ! $item->article->is_template && $item->article->collection_id === null,
                    'task_reminder' => isset($item->payload['task_id']) && $availableTasks->get($item->payload['task_id']) !== 'completed',
                    default => false,
                },
                'available' => $available, 'can_approve' => $canApprove,
                'title' => $available ? ($item->article !== null ? $item->article->title : ($item->title ?? $item->workspace?->name)) : null,
                'workspace' => $available ? $item->workspace?->only(['name', 'slug']) : null,
                'article_id' => $available ? $item->article_id : null,
                'task_id' => $available && $item->type === 'task_reminder' ? ($item->payload['task_id'] ?? null) : null,
            ];
        };

        return $items->map($present)->values();
    }

    public function index(Request $request): Response
    {
        $user = $this->recipient($request);
        $items = $this->items($user);
        $selectedId = $request->integer('item');
        $itemData = $selectedId ? $items->firstWhere('id', $selectedId) : null;
        if ($selectedId && ! $itemData) {
            abort(404);
        }
        if ($itemData && $itemData['available'] && in_array($itemData['type'], ['mcp_create', 'mcp_edit'], true)) {
            $payload = InboxItem::query()->whereKey($selectedId)->where('recipient_id', $user->id)->firstOrFail(['payload'])->payload;
            $itemData['content'] = $payload['content'] ?? [];
            $itemData['before'] = $payload['before'] ?? null;
            $itemData['proposed_icon'] = $payload['icon'] ?? null;
        }

        return Inertia::render('inbox/index', [
            'items' => $items,
            'selected' => $itemData,
            'workspaces' => $user->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color'])
                ->map(fn (Workspace $workspace): array => [
                    ...$workspace->only(['id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color']),
                    'role' => $workspace->getRelationValue('pivot')->role,
                ]),
        ]);
    }

    public function open(Request $request, InboxItem $inboxItem): RedirectResponse
    {
        $user = $this->recipient($request);
        abort_unless($inboxItem->recipient_id === $user->id, 404);
        if ($inboxItem->read_at === null) {
            $inboxItem->update(['read_at' => now()]);
        }

        if (! $request->boolean('open_in_inbox') && $inboxItem->type === 'task_reminder' && $inboxItem->workspace_id === null && isset($inboxItem->payload['task_id'])
            && Task::query()->where('user_id', $user->id)->whereKey($inboxItem->payload['task_id'])->exists()) {
            return redirect()->route('tasks.page', ['task' => $inboxItem->payload['task_id']]);
        }

        return redirect()->route('inbox.index', ['item' => $inboxItem->id]);
    }

    public function update(Request $request, InboxItem $inboxItem): RedirectResponse
    {
        abort_unless($inboxItem->recipient_id === $this->recipient($request)->id, 404);
        $data = $request->validate([
            'flagged' => ['required_without:unread', 'boolean'],
            'unread' => ['sometimes', 'accepted'],
        ]);
        if (isset($data['unread'])) {
            $data['read_at'] = null;
            unset($data['unread']);
        }
        $inboxItem->update($data);

        return back();
    }

    public function reschedule(Request $request, InboxItem $inboxItem, ArticleReminders $reminders, TaskService $tasks): RedirectResponse
    {
        $user = $this->recipient($request);
        abort_unless($inboxItem->recipient_id === $user->id && in_array($inboxItem->type, ['article_reminder', 'task_reminder'], true), 404);
        $data = $request->validate(['date' => ['required', 'date_format:Y-m-d'], 'timezone' => ['required', 'timezone']]);
        $date = CarbonImmutable::parse($data['date'], $data['timezone']);
        if ($date->lessThanOrEqualTo(CarbonImmutable::today($data['timezone']))) {
            throw ValidationException::withMessages(['date' => __('library.future_date')]);
        }

        DB::transaction(function () use ($user, $inboxItem, $date, $reminders, $tasks): void {
            $item = InboxItem::query()->whereKey($inboxItem->id)->where('recipient_id', $user->id)->lockForUpdate()->firstOrFail();
            if ($item->type === 'article_reminder') {
                $article = Article::query()->whereKey($item->article_id)->where('workspace_id', $item->workspace_id)
                    ->whereNull('collection_id')->where('is_template', false)->firstOrFail();
                Gate::authorize('view', $article);
                $reminders->set($user, $article, $date);
            } else {
                abort_unless($item->workspace_id === null && isset($item->payload['task_id']), 404);
                $task = Task::query()->whereKey($item->payload['task_id'])->where('user_id', $user->id)
                    ->where('status', '!=', 'completed')->lockForUpdate()->firstOrFail();
                $task = $tasks->update($task, ['due_date' => $date->toDateString()]);
                if ($task->remind_at && ! $task->remind_at->isFuture()) {
                    throw ValidationException::withMessages(['date' => __('library.reminder_lead')]);
                }
            }
            $item->update(['read_at' => $item->read_at ?? now()]);
        });

        return back();
    }

    public function destroy(Request $request, InboxItem $inboxItem): RedirectResponse
    {
        abort_unless($inboxItem->recipient_id === $this->recipient($request)->id, 404);
        $inboxItem->delete();

        return redirect()->route('inbox.index');
    }

    public function approve(Request $request, InboxItem $inboxItem, NativePlateBlocks $native, AudioBlockReferences $audioReferences): RedirectResponse
    {
        $user = $this->recipient($request);
        abort_unless($inboxItem->recipient_id === $user->id, 404);
        abort_unless(in_array($inboxItem->type, ['mcp_create', 'mcp_edit'], true), 404);
        $request->validate(['open_after' => ['sometimes', 'boolean']]);
        [$workspace, $article] = DB::transaction(function () use ($inboxItem, $user, $native, $audioReferences): array {
            $item = InboxItem::query()->whereKey($inboxItem->id)->where('recipient_id', $user->id)->lockForUpdate()->firstOrFail();
            $workspace = Workspace::query()->whereKey($item->workspace_id)->lockForUpdate()->firstOrFail();
            $payload = $item->payload;
            if ($payload === null || ! isset($payload['content'])) {
                throw ValidationException::withMessages(['proposal' => __('library.incomplete')]);
            }
            if ($item->type === 'mcp_create') {
                abort_unless($user->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
                if ($payload['native_blocks'] ?? false) {
                    try {
                        $native->validateReferences($payload['content'], [], $workspace, $user);
                    } catch (InvalidArgumentException $exception) {
                        throw ValidationException::withMessages(['proposal' => $exception->getMessage()]);
                    }
                }
                if (! isset($payload['title'])) {
                    throw ValidationException::withMessages(['proposal' => __('library.incomplete')]);
                }
                $parentId = $payload['parent_node_id'] ?? null;
                if ($parentId !== null && ! NavigationNode::query()->where('workspace_id', $workspace->id)->where('navigable_type', Article::class)->whereKey($parentId)->whereHasMorph('navigable', [Article::class])->exists()) {
                    throw ValidationException::withMessages(['proposal' => __('library.parent_missing')]);
                }
                $article = new Article(['title' => $payload['title'], ...isset($payload['icon']) ? ['icon' => $payload['icon'], 'icon_type' => 'lucide'] : []]);
                $article->forceFill(['created_by' => $user->id, 'updated_by' => $user->id, 'mcp_created' => true]);
                $workspace->articles()->save($article);
                app(DocumentTags::class)->validateLabels($payload['content'], [], $workspace->id, $user);
                $article->document()->create(['content' => $payload['content'], 'content_version' => 1]);
                $workspace->navigationNodes()->create([
                    'navigable_type' => Article::class, 'navigable_id' => $article->id, 'parent_id' => $parentId,
                    'position' => $workspace->navigationNodes()->where('parent_id', $parentId)->count(),
                ]);
            } else {
                $article = Article::query()->whereKey($item->article_id)->where('workspace_id', $workspace->id)->where('is_template', false)->lockForUpdate()->first();
                if (! $article) {
                    throw ValidationException::withMessages(['proposal' => __('library.document_missing')]);
                }
                Gate::forUser($user)->authorize('update', $article);
                $document = $article->document()->lockForUpdate()->first();
                $version = $document === null ? 1 : $document->content_version;
                if ($version !== ($payload['base_version'] ?? null)) {
                    throw ValidationException::withMessages(['proposal' => __('library.document_changed')]);
                }
                if ($payload['native_blocks'] ?? false) {
                    try {
                        $native->validateReferences($payload['content'], $document === null ? [] : ($document->content ?? []), $workspace, $user);
                    } catch (InvalidArgumentException $exception) {
                        throw ValidationException::withMessages(['proposal' => $exception->getMessage()]);
                    }
                }
                app(DocumentTags::class)->validateLabels($payload['content'], $document->content ?? [], $workspace->id, $user);
                if (isset($payload['icon']) && ($payload['before_icon'] ?? null) !== $article->only(['icon', 'icon_type', 'icon_path'])) {
                    throw ValidationException::withMessages(['proposal' => __('library.icon_changed')]);
                }
                if (isset($payload['icon'])) {
                    $oldIconPath = $article->icon_path;
                    $article->forceFill(['icon' => $payload['icon'], 'icon_type' => 'lucide', 'icon_path' => null]);
                    if ($oldIconPath) {
                        DB::afterCommit(fn () => Storage::disk(config('filesystems.content_disk'))->delete($oldIconPath));
                    }
                }
                if ($document === null) {
                    $document = $article->document()->create(['content' => $payload['content'], 'content_version' => 2]);
                } else {
                    $document->update(['content' => $payload['content'], 'content_version' => $version + 1]);
                }
                if ($payload['native_blocks'] ?? false) {
                    $audioReferences->removeUnlinked($article->id, $payload['content']);
                }
                $article->forceFill(['updated_by' => $user->id])->save();
                broadcast(new DocumentUpdated($article->id, $document->content_version))->toOthers();
            }
            $item->delete();

            return [$workspace, $article];
        });

        if (! $request->boolean('open_after', true)) {
            return redirect()->route('inbox.index');
        }

        return redirect()->route('articles.show', [$workspace, $article]);
    }
}
