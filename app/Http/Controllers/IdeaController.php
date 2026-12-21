<?php

namespace App\Http\Controllers;

use App\Models\Idea;
use App\Models\Workspace;
use App\Services\ConvertIdea;
use App\Services\IdeaContent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class IdeaController extends Controller
{
    public function page(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('ideas/index', [
            'userId' => $user->id,
            'workspaces' => $user->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'color', 'workspace_user.role']),
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $request->validate(['q' => ['nullable', 'string', 'max:200'], 'page' => ['integer', 'min:1']]);
        $query = $request->string('q')->trim()->toString();
        $items = Idea::query()->where('user_id', $request->user()->id)->where('title', '!=', '');
        if ($query !== '') {
            $items->where(function ($builder) use ($query): void {
                $builder->whereLike('title', '%'.$query.'%')->orWhereLike('plain_text', '%'.$query.'%');
            });
        }
        $page = $items->latest('updated_at')->latest('id')->simplePaginate(30, ['id', 'title', 'plain_text', 'has_audio', 'updated_at']);

        return response()->json(['data' => $page->getCollection()->map(fn (Idea $idea): array => [
            ...$idea->toArray(), 'preview' => str_contains($idea->plain_text, "\n") ? Str::limit(Str::squish(Str::after($idea->plain_text, "\n")), 100) : '',
        ]), 'more' => $page->hasMorePages()]);
    }

    public function store(Request $request): JsonResponse
    {
        $idea = Idea::query()->create(['user_id' => $request->user()->id, 'plain_text' => '', 'content' => [['type' => 'p', 'children' => [['text' => '']]]]]);

        return response()->json($idea->refresh(), 201);
    }

    public function show(Request $request, Idea $idea): JsonResponse
    {
        $idea->authorizeOwner($request->user());

        return response()->json($idea);
    }

    public function update(Request $request, Idea $idea, IdeaContent $content): JsonResponse
    {
        $idea->authorizeOwner($request->user());
        $data = $request->validate(['version' => ['required', 'integer', 'min:1'], 'content' => ['required', 'array', 'list', 'max:5000']]);
        $saved = DB::transaction(function () use ($idea, $content, $data): Idea {
            $current = $idea->locked((int) $data['version']);
            $content->save($current, $data['content']);

            return $current;
        });

        return response()->json($saved->only(['id', 'title', 'version', 'updated_at', 'has_audio']));
    }

    public function destroy(Request $request, Idea $idea): JsonResponse
    {
        $idea->authorizeOwner($request->user());
        $request->validate(['version' => ['required', 'integer', 'min:1']]);
        DB::transaction(fn () => $idea->locked($request->integer('version'))->discard());

        return response()->json(null, 204);
    }

    public function parents(Request $request, Workspace $workspace, ConvertIdea $converter): JsonResponse
    {
        $this->requireEditor($request, $workspace);

        return response()->json($converter->parents($workspace)->orderBy('articles.title')->get());
    }

    public function convert(Request $request, Idea $idea, ConvertIdea $converter): JsonResponse
    {
        $idea->authorizeOwner($request->user());
        $data = $request->validate(['title' => ['required', 'string', 'max:255'], 'workspace_id' => ['required', 'integer'], 'parent_id' => ['nullable', 'integer', 'min:1'], 'version' => ['required', 'integer', 'min:1']]);
        $workspace = Workspace::query()->findOrFail($request->integer('workspace_id'));
        $this->requireEditor($request, $workspace);
        $article = $converter->handle($idea, $request->integer('version'), $workspace, $data['title'], $request->integer('parent_id') ?: null);

        return response()->json(['url' => route('articles.show', [$workspace, $article])], 201);
    }

    private function requireEditor(Request $request, Workspace $workspace): void
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
    }
}
