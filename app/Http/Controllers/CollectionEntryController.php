<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreCollectionEntryRequest;
use App\Models\Article;
use App\Models\Collection;
use App\Models\Workspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

class CollectionEntryController extends Controller
{
    public function store(StoreCollectionEntryRequest $request, Workspace $workspace, Collection $collection): RedirectResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $article = new Article(['title' => '']);
        $article->workspace_id = $workspace->id;
        $article->created_by = $request->user()->id;
        $article->updated_by = $request->user()->id;
        $collection->articles()->save($article);
        $article->document()->create(['content' => []]);

        if ($request->boolean('open_after_create')) {
            return redirect()->route('articles.show', [$workspace, $article]);
        }

        return back();
    }

    public function destroy(Request $request, Workspace $workspace, Collection $collection, Article $article): Response|RedirectResponse
    {
        abort_unless($collection->workspace_id === $workspace->id && $article->workspace_id === $workspace->id && $article->collection_id === $collection->id, 404);
        Gate::authorize('delete', $article);
        $article->delete();

        if ($request->expectsJson()) {
            return response()->noContent();
        }

        return back(303);
    }
}
