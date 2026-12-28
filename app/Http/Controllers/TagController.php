<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Models\Tag;
use App\Models\TagLink;
use App\Models\Task;
use App\Models\User;
use App\Policies\ArticlePolicy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class TagController extends Controller
{
    private function member(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }

    public function page(Request $request, ?Tag $tag = null): Response
    {
        $user = $this->member($request);
        if ($tag) {
            abort_unless(Tag::visible($user)->whereKey($tag->id)->exists(), 404);
        }

        return Inertia::render('tags/index', [
            'workspaces' => $user->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'color', 'workspace_user.role']),
            'selectedId' => $tag?->id,
            'hits' => $tag ? $this->hits($user, $tag) : [],
        ]);
    }

    /** @return list<array<string,mixed>> */
    private function hits(User $user, Tag $tag): array
    {
        $links = TagLink::query()->where('tag_id', $tag->id)
            ->whereIn('article_id', ArticlePolicy::viewableBy($user)->select('articles.id'))->get();
        $articles = Article::query()->with('workspace:id,name,slug')->whereKey($links->pluck('article_id'))->get()->keyBy('id');
        $hits = [];
        foreach ($links as $link) {
            $article = $articles->get($link->article_id);
            if (! $article || ($tag->workspace_id && $article->workspace_id !== $tag->workspace_id)) {
                continue;
            }
            $fragment = $link->block_id !== '' ? '#b='.rawurlencode($link->block_id) : '';
            $fragment .= match ($link->kind) {
                'label' => '&label='.$link->position,
                'text' => '&text='.$link->id,
                default => '',
            };
            $hits[] = [
                'title' => $article->title, 'workspace' => $article->workspace?->name, 'workspace_id' => $article->workspace_id,
                'icon' => $article->icon, 'icon_type' => $article->icon_type, 'icon_color' => $article->icon_color,
                'icon_url' => $article->icon_type === 'upload' && $article->workspace
                    ? route('articles.icon.show', ['workspace' => $article->workspace->slug, 'article' => $article->id, 'v' => $article->updated_at?->getTimestamp()], false)
                    : null,
                'kind' => $link->kind, 'excerpt' => $link->kind === 'label' ? $tag->name : $link->excerpt,
                'orphan' => $link->orphan, 'id' => $link->id, 'article_id' => $article->id,
                'url' => route('public-articles.show', $article->public_id).($link->orphan ? '?reattach='.$link->id : $fragment),
            ];
        }
        if ($tag->user_id === $user->id) {
            foreach (Task::query()->where('user_id', $user->id)->whereIn('id', DB::table('tag_task')->where('tag_id', $tag->id)->select('task_id'))->get(['id', 'title', 'workspace_id']) as $task) {
                $hits[] = ['id' => $task->id, 'title' => $task->title, 'kind' => 'task', 'workspace_id' => $task->workspace_id, 'url' => route('tasks.page', ['task' => $task->id])];
            }
        }

        return $hits;
    }

    public function catalog(Request $request): JsonResponse
    {
        $user = $this->member($request);
        $workspaces = $user->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'workspace_user.role']);
        $tags = Tag::visible($user)->orderBy('name')->get()->map(fn (Tag $tag) => [
            ...$tag->only('id', 'name', 'workspace_id', 'color', 'icon'), 'scope' => $tag->scopeName(),
        ]);

        return response()->json(['tags' => $tags, 'workspaces' => $workspaces, 'admin' => (bool) $user->is_admin])->header('Cache-Control', 'private, no-store');
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['scope' => ['required', Rule::in(['personal', 'workspace', 'global'])], 'workspace_id' => ['nullable', 'required_if:scope,workspace', 'integer', 'min:1']]);
        $tag = new Tag([
            'user_id' => $data['scope'] === 'personal' ? $this->member($request)->id : null,
            'workspace_id' => $data['scope'] === 'workspace' ? (int) $data['workspace_id'] : null,
        ]);

        return $this->save($request, $tag);
    }

    public function update(Request $request, Tag $tag): JsonResponse
    {
        return $this->save($request, $tag);
    }

    private function save(Request $request, Tag $tag): JsonResponse
    {
        abort_unless($tag->manageable($this->member($request)), 403);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('tags')->where('user_id', $tag->user_id)->where('workspace_id', $tag->workspace_id)->ignore($tag->id)],
            'color' => ['required', 'string', Rule::in(explode(' ', 'default slate gray zinc neutral stone red orange amber yellow lime green emerald teal cyan sky blue indigo violet purple fuchsia pink rose'))],
            'icon' => ['required', 'string', 'max:48'],
        ]);
        $tag->fill($data);
        $tag->global_name = $tag->scopeName() === 'global' ? $tag->name : null;
        $tag->save();

        return response()->json([...$tag->toArray(), 'scope' => $tag->scopeName()]);
    }

    public function destroy(Request $request, Tag $tag): JsonResponse
    {
        abort_unless($tag->manageable($this->member($request), true), 403);
        $tag->delete();

        return response()->json(null, 204);
    }
}
