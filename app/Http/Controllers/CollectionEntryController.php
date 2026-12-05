<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreCollectionEntryRequest;
use App\Models\Article;
use App\Models\Collection;
use App\Models\Workspace;
use App\Services\CopyTemplateDocument;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class CollectionEntryController extends Controller
{
    public function store(StoreCollectionEntryRequest $request, Workspace $workspace, Collection $collection, CopyTemplateDocument $copier): RedirectResponse|JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $location = $request->validated('location');
        if ($location !== null) {
            abort_unless($collection->properties()->whereKey($location['property_id'])->where('type', 'location')->exists(), 422);
        }

        $validated = $request->validated();
        $templateId = array_key_exists('template_id', $validated) ? $validated['template_id'] : $collection->default_template_id;
        $template = $templateId ? $workspace->articles()->where('is_template', true)->whereKey($templateId)->firstOrFail() : null;
        $article = DB::transaction(function () use ($request, $workspace, $collection, $location, $template, $copier): Article {
            // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
            $article = new Article(['title' => $request->validated('title') ?? $template?->title ?? '']);
            $article->workspace_id = $workspace->id;
            $article->created_by = $request->user()->id;
            $article->updated_by = $request->user()->id;
            $collection->articles()->save($article);
            if ($template) {
                $copier->copy($template, $article);
            } else {
                $article->document()->create(['content' => []]);
            }
            if ($location !== null) {
                $article->propertyValues()->forceCreate([
                    'property_id' => $location['property_id'],
                    'latitude' => $location['latitude'],
                    'longitude' => $location['longitude'],
                ]);
            }

            return $article;
        });

        if ($request->expectsJson()) {
            return response()->json(['id' => $article->id], 201);
        }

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
