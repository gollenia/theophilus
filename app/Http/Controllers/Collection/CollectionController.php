<?php

namespace App\Http\Controllers\Collection;

use App\Actions\SortCollectionEntries;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreCollectionRequest;
use App\Http\Requests\UpdateCollectionRequest;
use App\Models\Article;
use App\Models\Collection;
use App\Models\User;
use App\Models\Workspace;
use App\Services\DuplicateTreeItem;
use App\Services\FormulaService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;

class CollectionController extends Controller
{
    public function show(Workspace $workspace, Collection $collection, FormulaService $formulaService): Response
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless(request()->user()->workspaces()->whereKey($workspace->id)->exists(), 403);

        $view = $collection->views()->where('presentation_type', 'table')->with(['columns.property.options', 'columns.property.formula'])->firstOrFail();
        $availableViews = $collection->views()->whereIn('presentation_type', ['table', 'cards', 'board', 'timeline', 'map', 'calendar', 'gantt'])->whereNull('archived_at')->pluck('presentation_type')->unique()->values();
        $viewNames = $collection->views()->whereIn('presentation_type', $availableViews)->whereNull('archived_at')->pluck('name', 'presentation_type');
        $viewIcons = $collection->views()->whereIn('presentation_type', $availableViews)->whereNull('archived_at')->get(['presentation_type', 'settings'])->mapWithKeys(fn ($item): array => [$item->presentation_type => ['icon' => $item->settings['icon'] ?? null, 'icon_type' => $item->settings['icon_type'] ?? null]]);
        $sorts = $view->query_definition['sorts'] ?? [];
        $entries = $collection->articles()->with(['propertyValues.options', 'propertyValues.person:id,name', 'outgoingRelations.targetArticle']);

        $collection->load(['properties.options', 'properties.formula']);
        app(SortCollectionEntries::class)->apply($entries, $collection, $sorts);

        if ($collection->properties->contains('type', 'person')) {
            $people = $workspace->members()->orderBy('name')->get(['users.id', 'users.name']);
            $collection->properties->where('type', 'person')->each(fn ($property) => $property->setAttribute('people', $people));
            $view->columns->pluck('property')->filter()->where('type', 'person')->each(fn ($property) => $property->setAttribute('people', $people));
        }
        if ($collection->properties->whereIn('type', ['last_edited_time', 'word_count', 'reading_time'])->isNotEmpty()) {
            $entries->with('document:id,article_id,content,updated_at');
        }
        $formulas = $collection->properties->where('type', 'formula');
        $rows = $entries->get();
        foreach ($rows as $entry) {
            $results = [];
            foreach ($formulas as $property) {
                try {
                    if (! $property->formula) {
                        throw new InvalidArgumentException;
                    }
                    $results[$property->id] = ['value' => $formulaService->evaluate($property->formula->expression, $collection, $entry), 'error' => null];
                } catch (InvalidArgumentException $exception) {
                    $results[$property->id] = ['value' => null, 'error' => 'Die Formel konnte für diesen Eintrag nicht berechnet werden. Prüfe die Werte und den Ausdruck.'];
                }
            }
            $entry->setAttribute('formula_results', $results);
        }

        return Inertia::render('collections/show', [
            'workspace' => $this->workspaceSummary($workspace),
            'collection' => $collection->only(['id', 'name', 'description', 'icon', 'icon_type', 'updated_at', 'default_template_id']),
            'view' => $view,
            'boardView' => $collection->views()->where('presentation_type', 'board')->whereNull('archived_at')->first(['id', 'settings']),
            'timelineView' => $collection->views()->where('presentation_type', 'timeline')->whereNull('archived_at')->first(['id', 'settings']),
            'mapView' => $collection->views()->where('presentation_type', 'map')->whereNull('archived_at')->first(['id', 'settings']),
            'calendarView' => $collection->views()->where('presentation_type', 'calendar')->whereNull('archived_at')->first(['id', 'settings']),
            'ganttView' => $collection->views()->where('presentation_type', 'gantt')->whereNull('archived_at')->first(['id', 'settings']),
            'availableViews' => $availableViews,
            'viewNames' => $viewNames,
            'viewIcons' => $viewIcons,
            'properties' => $view->columns->sortBy('position')->pluck('property')->filter()->values(),
            'cardProperties' => $collection->properties->sortBy('position')->values(),
            'formulaProperties' => $collection->properties->whereNotIn('type', ['formula', 'rollup', 'created_time', 'last_edited_time', 'word_count', 'reading_time'])->values(),
            'entries' => $rows,
            'articles' => $workspace->navigationTree(),
            'workspaces' => request()->user()->workspaces()->orderBy('name')
                ->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color'])
                ->map(fn (Workspace $item): array => $this->workspaceSummary($item)),
        ]);
    }

    public function store(StoreCollectionRequest $request, Workspace $workspace): RedirectResponse
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);

        $parentId = $request->integer('parent_id') ?: null;
        if ($parentId !== null) {
            $parent = $workspace->navigationNodes()->findOrFail($parentId);
            abort_unless($parent->navigable_type === Article::class, 422);
        }

        $collection = $workspace->collections()->create(['name' => $request->string('name')->toString()]);
        $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Alle Einträge', 'presentation_type' => 'table', 'query_definition' => ['sorts' => []]]);
        $workspace->navigationNodes()->create([
            'navigable_type' => Collection::class,
            'navigable_id' => $collection->id,
            'parent_id' => $parentId,
            'position' => $workspace->navigationNodes()->where('parent_id', $parentId)->count(),
        ]);

        return redirect()->route('collections.show', [$workspace, $collection]);
    }

    public function duplicate(Request $request, Workspace $workspace, Collection $collection, DuplicateTreeItem $duplicator): RedirectResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        $user = $request->user();
        abort_unless($user instanceof User && $user->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        try {
            $copy = $duplicator->collection($collection, $user);
        } catch (InvalidArgumentException $exception) {
            throw ValidationException::withMessages(['duplicate' => $exception->getMessage()]);
        } catch (\Throwable $exception) {
            report($exception);
            throw ValidationException::withMessages(['duplicate' => 'Das Element konnte nicht vollständig dupliziert werden.']);
        }

        return redirect()->route('collections.show', [$workspace, $copy]);
    }

    public function update(UpdateCollectionRequest $request, Workspace $workspace, Collection $collection): RedirectResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $collection->update($request->validated());

        return back();
    }

    public function destroy(Request $request, Workspace $workspace, Collection $collection): RedirectResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivot('role', 'owner')->exists(), 403);
        DB::transaction(function () use ($collection): void {
            $collection->articles()->each(function (Article $article): void {
                $article->delete();
            });
            Article::withTrashed()->where('collection_id', $collection->id)->update(['collection_id' => null]);
            $collection->navigationNode()->delete();
            $collection->delete();
        });

        return redirect()->route('workspaces.show', $workspace, 303);
    }

    /** @return array{id: int, name: string, description: string|null, slug: string, icon: string|null, icon_type: string|null, color: string|null, role: string} */
    private function workspaceSummary(Workspace $workspace): array
    {
        return [
            'id' => $workspace->id,
            'name' => $workspace->name,
            'description' => $workspace->description,
            'slug' => $workspace->slug,
            'icon' => $workspace->icon,
            'icon_type' => $workspace->icon_type,
            'color' => $workspace->color,
            // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
            'role' => $workspace->pivot?->role ?? request()->user()->workspaces()->whereKey($workspace->id)->value('workspace_user.role'),
        ];
    }
}
