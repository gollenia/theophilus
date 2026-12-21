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
use App\Services\AudioBlockReferences;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;

class InboxController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $items = InboxItem::query()->where('recipient_id', $user->id)
            ->with(['workspace:id,name,slug', 'article:id,workspace_id,title', 'actor:id,name'])
            ->latest('id')->get(['id', 'recipient_id', 'actor_id', 'workspace_id', 'article_id', 'type', 'title', 'payload', 'read_at', 'created_at']);
        $roles = $user->workspaces()->pluck('workspace_user.role', 'workspaces.id');
        $shares = ArticleShare::query()->where('recipient_user_id', $user->id)->whereNotNull('accepted_at')
            ->whereIn('article_id', $items->pluck('article_id')->filter()->unique())->get(['article_id', 'permission'])->groupBy('article_id');
        $selectedId = $request->integer('item');
        $selected = $selectedId ? $items->firstWhere('id', $selectedId) : null;
        if ($selectedId && ! $selected) {
            abort(404);
        }
        $taskIds = $items->where('type', 'task_reminder')->pluck('payload.task_id')->filter()->unique();
        $availableTasks = Task::query()->where('user_id', $user->id)->whereIn('id', $taskIds)->pluck('id');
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
                'task_reminder' => $item->workspace_id === null && $availableTasks->contains($item->payload['task_id'] ?? null),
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
                'available' => $available, 'can_approve' => $canApprove,
                'title' => $available ? ($item->article !== null ? $item->article->title : ($item->title ?? $item->workspace?->name)) : null,
                'workspace' => $available ? $item->workspace?->only(['name', 'slug']) : null,
                'article_id' => $available ? $item->article_id : null,
                'task_id' => $available && $item->type === 'task_reminder' ? ($item->payload['task_id'] ?? null) : null,
            ];
        };
        $itemData = $selected ? $present($selected) : null;
        if ($selected && $itemData['available'] && in_array($selected->type, ['mcp_create', 'mcp_edit'], true)) {
            $payload = InboxItem::query()->whereKey($selected->id)->where('recipient_id', $user->id)->firstOrFail(['payload'])->payload;
            $itemData['content'] = $payload['content'] ?? [];
            $itemData['before'] = $payload['before'] ?? null;
            $itemData['proposed_icon'] = $payload['icon'] ?? null;
        }

        return Inertia::render('inbox/index', [
            'items' => $items->map($present)->values(),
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
        abort_unless($inboxItem->recipient_id === $request->user()->id, 404);
        if ($inboxItem->read_at === null) {
            $inboxItem->update(['read_at' => now()]);
        }

        if ($inboxItem->type === 'task_reminder' && $inboxItem->workspace_id === null && isset($inboxItem->payload['task_id'])
            && Task::query()->where('user_id', $request->user()->id)->whereKey($inboxItem->payload['task_id'])->exists()) {
            return redirect()->route('tasks.page', ['task' => $inboxItem->payload['task_id']]);
        }

        return redirect()->route('inbox.index', ['item' => $inboxItem->id]);
    }

    public function destroy(Request $request, InboxItem $inboxItem): RedirectResponse
    {
        abort_unless($inboxItem->recipient_id === $request->user()->id, 404);
        $inboxItem->delete();

        return redirect()->route('inbox.index');
    }

    public function approve(Request $request, InboxItem $inboxItem, NativePlateBlocks $native, AudioBlockReferences $audioReferences): RedirectResponse
    {
        abort_unless($inboxItem->recipient_id === $request->user()->id, 404);
        abort_unless(in_array($inboxItem->type, ['mcp_create', 'mcp_edit'], true), 404);
        $request->validate(['open_after' => ['sometimes', 'boolean']]);
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        [$workspace, $article] = DB::transaction(function () use ($inboxItem, $user, $native, $audioReferences): array {
            $item = InboxItem::query()->whereKey($inboxItem->id)->where('recipient_id', $user->id)->lockForUpdate()->firstOrFail();
            $workspace = Workspace::query()->whereKey($item->workspace_id)->lockForUpdate()->firstOrFail();
            $payload = $item->payload;
            if ($payload === null || ! isset($payload['content'])) {
                throw ValidationException::withMessages(['proposal' => 'Der Vorschlag ist nicht vollständig.']);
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
                    throw ValidationException::withMessages(['proposal' => 'Der Vorschlag ist nicht vollständig.']);
                }
                $parentId = $payload['parent_node_id'] ?? null;
                if ($parentId !== null && ! NavigationNode::query()->where('workspace_id', $workspace->id)->where('navigable_type', Article::class)->whereKey($parentId)->whereHasMorph('navigable', [Article::class])->exists()) {
                    throw ValidationException::withMessages(['proposal' => 'Die übergeordnete Seite ist nicht mehr verfügbar.']);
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
                    throw ValidationException::withMessages(['proposal' => 'Das Dokument ist nicht mehr verfügbar.']);
                }
                Gate::forUser($user)->authorize('update', $article);
                $document = $article->document()->lockForUpdate()->first();
                $version = $document === null ? 1 : $document->content_version;
                if ($version !== ($payload['base_version'] ?? null)) {
                    throw ValidationException::withMessages(['proposal' => 'Das Dokument wurde inzwischen geändert. Bitte erstelle einen neuen Vorschlag.']);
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
                    throw ValidationException::withMessages(['proposal' => 'Das Dokument-Icon wurde inzwischen geändert. Bitte erstelle einen neuen Vorschlag.']);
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
