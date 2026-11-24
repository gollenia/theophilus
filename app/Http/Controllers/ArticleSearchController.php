<?php

namespace App\Http\Controllers;

use App\Actions\SearchArticles;
use App\Http\Requests\SearchArticlesRequest;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;

class ArticleSearchController extends Controller
{
    public function index(SearchArticlesRequest $request, Workspace $workspace, SearchArticles $searchArticles): JsonResponse
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists(), 404);

        return response()->json([
            'data' => $searchArticles->handle($workspace, $request->string('q')->toString()),
        ]);
    }
}
