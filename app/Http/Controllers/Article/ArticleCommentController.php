<?php

namespace App\Http\Controllers\Article;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\Comment;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class ArticleCommentController extends Controller
{
    private const ANNOTATION_COLORS = 'in:red,orange,amber,yellow,lime,green,emerald,teal,cyan,sky,blue,indigo,violet,purple,fuchsia,pink,rose,neutral,gray';

    public function annotations(Workspace $workspace, Article $article): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);

        return response()->json($article->comments()->whereNotNull('annotation_color')->orderBy('id')->get(['id', 'block_id', 'body', 'annotation_color']));
    }

    public function storeAnnotation(Request $request, Workspace $workspace, Article $article): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('update', $article);
        $data = $request->validate(['block_id' => ['required', 'string', 'max:255'], 'body' => ['required', 'string', 'max:10000'], 'annotation_color' => ['required', self::ANNOTATION_COLORS]]);
        $comment = new Comment($data);
        $comment->workspace_id = $workspace->id;
        $comment->author_id = $request->user()->id;
        $article->comments()->save($comment);

        return response()->json($comment, 201);
    }

    public function updateAnnotation(Request $request, Workspace $workspace, Article $article, Comment $comment): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id && $comment->article_id === $article->id && $comment->annotation_color !== null, 404);
        Gate::authorize('update', $article);
        $data = $request->validate(['body' => ['required', 'string', 'max:10000'], 'annotation_color' => ['required', self::ANNOTATION_COLORS]]);
        $comment->update($data);

        return response()->json($comment);
    }

    public function destroyAnnotation(Workspace $workspace, Article $article, Comment $comment): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id && $comment->article_id === $article->id && $comment->annotation_color !== null, 404);
        Gate::authorize('update', $article);
        $comment->delete();

        return response()->json(null, 204);
    }

    public function summary(Workspace $workspace, Article $article): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);

        $summary = $article->comments()->whereNotNull('block_id')->whereNull('parent_id')
            ->selectRaw('block_id, COUNT(*) as total, SUM(CASE WHEN resolved_at IS NULL THEN 1 ELSE 0 END) as open_count')
            ->groupBy('block_id')->get();

        return response()->json($summary);
    }

    public function index(Request $request, Workspace $workspace, Article $article): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);
        $data = $request->validate(['block_id' => ['required', 'string', 'max:255']]);

        return response()->json($article->comments()->where('block_id', $data['block_id'])->whereNull('parent_id')
            ->with(['author:id,name', 'replies.author:id,name'])->orderBy('created_at')->get());
    }

    public function store(Request $request, Workspace $workspace, Article $article): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('update', $article);
        $data = $request->validate(['block_id' => ['required', 'string', 'max:255'], 'body' => ['required', 'string', 'max:10000'], 'parent_id' => ['nullable', 'integer']]);
        $parent = isset($data['parent_id']) ? $article->comments()->whereNull('parent_id')->where('block_id', $data['block_id'])->whereKey($data['parent_id'])->first() : null;
        if (isset($data['parent_id']) && (! $parent || $parent->resolved_at)) {
            throw ValidationException::withMessages(['parent_id' => 'Der Kommentar ist nicht verfügbar.']);
        }

        $comment = new Comment(['block_id' => $data['block_id'], 'body' => $data['body']]);
        $comment->workspace_id = $workspace->id;
        $comment->author_id = $request->user()->id;
        $comment->parent_id = $parent?->id;
        $article->comments()->save($comment);

        return response()->json($comment->load('author:id,name'), 201);
    }

    public function update(Request $request, Workspace $workspace, Article $article, Comment $comment): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id && $comment->article_id === $article->id && $comment->parent_id === null, 404);
        Gate::authorize('update', $article);
        $data = $request->validate(['resolved' => ['required', 'boolean']]);
        $comment->update(['resolved_at' => $data['resolved'] ? now() : null]);

        return response()->json($comment->load(['author:id,name', 'replies.author:id,name']));
    }
}
