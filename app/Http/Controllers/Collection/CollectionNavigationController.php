<?php

namespace App\Http\Controllers\Collection;

use App\Actions\SortCollectionEntries;
use App\Http\Controllers\Controller;
use App\Models\Collection;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CollectionNavigationController extends Controller
{
    public function index(Request $request, Workspace $workspace, Collection $collection, SortCollectionEntries $sorter): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        $query = $collection->articles()->where('workspace_id', $workspace->id)->where('is_template', false);
        $view = $collection->views()->where('presentation_type', 'table')->firstOrFail();
        $sorter->apply($query, $collection, $view->query_definition['sorts'] ?? []);
        $rows = $query->get(['articles.id', 'articles.title', 'articles.icon', 'articles.icon_type', 'articles.icon_color', 'articles.public_uuid']);

        return response()->json([
            'entries' => $rows->map(fn ($article) => $article->only(['id', 'title', 'icon', 'icon_type', 'icon_color', 'public_id'])),
        ]);
    }
}
