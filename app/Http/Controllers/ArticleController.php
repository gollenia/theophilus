<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreArticleRequest;
use App\Http\Requests\UpdateArticleRequest;
use App\Models\Article;
use App\Models\Workspace;
use App\Services\DuplicateTreeItem;
use App\Services\FormulaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;

class ArticleController extends Controller
{
    public function show(Workspace $workspace, Article $article, FormulaService $formulaService): Response
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);

        $inspector = null;
        if ($article->collection_id && request()->user()->workspaces()->whereKey($workspace->id)->exists()) {
            $collection = $article->collection()->with(['properties.options', 'properties.formula'])->first();
            if ($collection && $collection->workspace_id === $workspace->id) {
                $article->load(['propertyValues.options', 'outgoingRelations.targetArticle']);
                $results = [];
                foreach ($collection->properties->where('type', 'formula') as $property) {
                    try {
                        if (! $property->formula) {
                            throw new InvalidArgumentException;
                        }
                        $results[$property->id] = ['value' => $formulaService->evaluate($property->formula->expression, $collection, $article), 'error' => null];
                    } catch (InvalidArgumentException $exception) {
                        $results[$property->id] = ['value' => null, 'error' => true];
                    }
                }
                $article->setAttribute('formula_results', $results);
                $inspector = [
                    'collection' => $collection->only(['id', 'name']),
                    'properties' => $collection->properties->sortBy('position')->values(),
                    'entry' => $article,
                    'canEdit' => request()->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(),
                ];
            }
        }

        return Inertia::render('articles/show', [
            'workspace' => $this->workspaceSummary($workspace),
            'article' => $article,
            'propertyInspector' => $inspector,
            'document' => $article->document,
            'canEditCoverImage' => $article->collection_id !== null && Gate::allows('update', $article),
            'articles' => $workspace->navigationTree(),
            'workspaces' => request()->user()->workspaces()
                ->orderBy('name')
                ->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type'])
                ->map(fn (Workspace $workspace): array => $this->workspaceSummary($workspace)),
        ]);
    }

    public function store(StoreArticleRequest $request, Workspace $workspace): RedirectResponse
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $parentId = $request->integer('parent_id') ?: null;
        if ($parentId !== null) {
            $parent = $workspace->navigationNodes()->findOrFail($parentId);
            abort_unless($parent->navigable_type === Article::class, 422);
        }

        $article = new Article(['title' => $request->string('title')->toString()]);
        $article->created_by = $request->user()->id;
        $article->updated_by = $request->user()->id;
        $workspace->articles()->save($article);
        $article->document()->create(['content' => []]);
        $workspace->navigationNodes()->create([
            'navigable_type' => Article::class,
            'navigable_id' => $article->id,
            'parent_id' => $parentId,
            'position' => $workspace->navigationNodes()->where('parent_id', $parentId)->count(),
        ]);

        return redirect()->route('articles.show', [$workspace, $article]);
    }

    public function update(UpdateArticleRequest $request, Workspace $workspace, Article $article): JsonResponse|RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('update', $article);
        $data = $request->validated();
        if (array_key_exists('content', $data)) {
            $document = $article->document;
            if ($document->content_version !== $data['content_version']) {
                return response()->json(['message' => 'Document was updated elsewhere.', 'document' => $document], 409);
            }
            $document->update(['content' => $data['content'], 'content_version' => $document->content_version + 1]);

            return response()->json(['content_version' => $document->content_version]);
        }
        $article->fill($data);
        $article->updated_by = $request->user()->id;
        $article->save();

        if ($request->expectsJson()) {
            return response()->json($article->only(['id', 'title']));
        }

        return back();
    }

    public function duplicate(Request $request, Workspace $workspace, Article $article, DuplicateTreeItem $duplicator): RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id && $article->collection_id === null, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        try {
            $copy = $duplicator->page($article, $request->user());
        } catch (InvalidArgumentException $exception) {
            throw ValidationException::withMessages(['duplicate' => $exception->getMessage()]);
        } catch (\Throwable $exception) {
            report($exception);
            throw ValidationException::withMessages(['duplicate' => 'Das Element konnte nicht vollständig dupliziert werden.']);
        }

        return redirect()->route('articles.show', [$workspace, $copy]);
    }

    public function destroy(Workspace $workspace, Article $article): RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('delete', $article);
        $article->delete();

        return redirect()->route('workspaces.show', $workspace, 303);
    }

    /** @return array{id: int, name: string, slug: string, icon: string|null, role: string} */
    private function workspaceSummary(Workspace $workspace): array
    {
        $role = $workspace->pivot?->role
            ?? request()->user()->workspaces()->whereKey($workspace->id)->value('workspace_user.role');

        return [
            'id' => $workspace->id,
            'name' => $workspace->name,
            'slug' => $workspace->slug,
            'icon' => $workspace->icon,
            'icon_type' => $workspace->icon_type,
            'role' => $role,
        ];
    }
}
