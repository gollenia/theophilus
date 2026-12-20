<?php

namespace App\Http\Controllers\Article;

use App\Actions\SearchArticles;
use App\Http\Controllers\Controller;
use App\Http\Requests\SearchArticlesRequest;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;

class ArticleSearchController extends Controller
{
    public function global(SearchArticlesRequest $request, SearchArticles $searchArticles): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $workspace = null;
        if ($request->filled('workspace_id')) {
            $workspace = $user->workspaces()->whereKey($request->integer('workspace_id'))->firstOrFail();
        }

        return response()->json($searchArticles->handle($workspace, $request->string('q')->toString(), $user, $request->validated()));
    }

    public function index(SearchArticlesRequest $request, Workspace $workspace, SearchArticles $searchArticles): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        abort_unless($user->workspaces()->whereKey($workspace->id)->exists(), 404);

        return response()->json($searchArticles->handle($workspace, $request->string('q')->toString(), $user, $request->validated()));
    }
}
