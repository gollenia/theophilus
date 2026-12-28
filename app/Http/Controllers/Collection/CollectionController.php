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
use App\Services\Catalogs\CatalogRegistry;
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

        $entriesOnly = request()->header('X-Inertia-Partial-Component') === 'collections/show'
            && request()->header('X-Inertia-Partial-Data') === 'entries'
            && request()->header('X-Inertia');
        $view = $collection->views()->where('presentation_type', 'table')->firstOrFail();
        $collection->load($entriesOnly ? ['properties.formula'] : ['properties.options', 'properties.formula']);
        $catalogs = $entriesOnly ? [] : app(CatalogRegistry::class)->page($workspace->id, $collection->properties);
        $sorts = $view->query_definition['sorts'] ?? [];
        $entries = $collection->articles()->with(['propertyValues.options', 'propertyValues.person:id,name', 'outgoingRelations.targetArticle']);
        if ($collection->properties->whereIn('type', ['last_edited_time', 'word_count', 'reading_time'])->isNotEmpty()) {
            $entries->with('document:id,article_id,content,updated_at');
        }

        if ($entriesOnly) {
            $ids = $this->changedRows($sorts);
            if ($ids) {
                $rows = (clone $entries)->whereKey($ids)->get();
                if ($rows->count() === count($ids)) {
                    $formulaService->populateResults($collection, $rows);

                    return Inertia::render('collections/show', ['entries' => Inertia::merge($rows)->matchOn('id')]);
                }
            }
        }

        app(SortCollectionEntries::class)->apply($entries, $collection, $sorts);
        $rows = $entries->get();
        $previews = $formulaService->populateResults($collection, $rows, includePreviews: ! $entriesOnly);

        if ($entriesOnly) {
            return Inertia::render('collections/show', ['entries' => $rows]);
        }

        $view->load(['columns.property.options', 'columns.property.formula']);
        foreach ($view->columns as $column) {
            if (isset($previews[$column->property_id])) {
                $column->property->formula?->setAttribute('preview', $previews[$column->property_id]);
            }
        }
        $availableViews = $collection->views()->whereIn('presentation_type', ['table', 'cards', 'board', 'timeline', 'map', 'calendar', 'gantt', 'list', 'dashboard', 'matching'])->whereNull('archived_at')->pluck('presentation_type')->unique()->values();
        $viewNames = $collection->views()->whereIn('presentation_type', $availableViews)->whereNull('archived_at')->pluck('name', 'presentation_type');
        $viewIcons = $collection->views()->whereIn('presentation_type', $availableViews)->whereNull('archived_at')->get(['presentation_type', 'settings'])->mapWithKeys(fn ($item): array => [$item->presentation_type => ['icon' => $item->settings['icon'] ?? null, 'icon_type' => $item->settings['icon_type'] ?? null]]);
        if ($collection->properties->contains('type', 'person')) {
            $people = $workspace->members()->orderBy('name')->get(['users.id', 'users.name']);
            $collection->properties->where('type', 'person')->each(fn ($property) => $property->setAttribute('people', $people));
            $view->columns->pluck('property')->filter()->where('type', 'person')->each(fn ($property) => $property->setAttribute('people', $people));
        }

        return Inertia::render('collections/show', [
            'workspace' => $this->workspaceSummary($workspace),
            'collection' => $collection->only(['id', 'name', 'description', 'icon', 'icon_type', 'icon_color', 'updated_at', 'default_template_id']),
            'view' => $view,
            'boardView' => $collection->views()->where('presentation_type', 'board')->whereNull('archived_at')->first(['id', 'settings']),
            'timelineView' => $collection->views()->where('presentation_type', 'timeline')->whereNull('archived_at')->first(['id', 'settings']),
            'mapView' => $collection->views()->where('presentation_type', 'map')->whereNull('archived_at')->first(['id', 'settings']),
            'calendarView' => $collection->views()->where('presentation_type', 'calendar')->whereNull('archived_at')->first(['id', 'settings']),
            'matchingView' => fn () => $availableViews->contains('matching') ? [
                'view' => $collection->views()->where('presentation_type', 'matching')->whereNull('archived_at')->first(['id', 'settings']),
                'user' => request()->user()->id,
                'sources' => $this->matchingSources($workspace, $collection, app(CatalogRegistry::class)),
            ] : null,
            'ganttView' => $collection->views()->where('presentation_type', 'gantt')->whereNull('archived_at')->first(['id', 'settings']),
            'availableViews' => $availableViews,
            'viewNames' => $viewNames,
            'viewIcons' => $viewIcons,
            'catalogs' => $catalogs,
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

    /** @return list<array{id: int, name: string, catalogs: list<string>}> */
    private function matchingSources(Workspace $workspace, Collection $collection, CatalogRegistry $registry): array
    {
        $targets = $registry->referencedCodes($collection->properties);
        if (! $targets) {
            return [];
        }

        $sources = $workspace->collections()->whereNull('archived_at')->whereKeyNot($collection->id)
            ->with(['properties' => fn ($query) => $query->whereIn('type', ['catalog', 'repeater'])
                ->select(['id', 'collection_id', 'configuration'])])
            ->orderBy('name')->get(['id', 'name']);

        $result = [];
        foreach ($sources as $source) {
            $codes = array_intersect($targets, $registry->referencedCodes($source->properties));
            if ($codes) {
                $result[] = ['id' => $source->id, 'name' => $source->name, 'catalogs' => array_values($codes)];
            }
        }

        return $result;
    }

    /**
     * A changed sort key or a missing row requires the complete ordered result.
     *
     * @param  list<array{property_id: int}>  $sorts
     * @return list<int>
     */
    private function changedRows(array $sorts): array
    {
        $cells = explode(',', request()->header('X-Collection-Cells', ''));
        if (count($cells) > 100) {
            return [];
        }

        $sortKeys = array_column($sorts, 'property_id');
        $ids = [];
        foreach ($cells as $cell) {
            if (! preg_match('/^([1-9][0-9]{0,18}):([1-9][0-9]{0,18})$/D', $cell, $match)
                || in_array((int) $match[2], $sortKeys)) {
                return [];
            }
            $ids[(int) $match[1]] = true;
        }

        return array_keys($ids);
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
        $collection->views()->create(['workspace_id' => $workspace->id, 'name' => __('collections.table'), 'presentation_type' => 'table', 'query_definition' => ['sorts' => []]]);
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
            throw ValidationException::withMessages(['duplicate' => __('collections.duplicate')]);
        }

        return redirect()->route('collections.show', [$workspace, $copy]);
    }

    public function update(UpdateCollectionRequest $request, Workspace $workspace, Collection $collection): RedirectResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        DB::transaction(function () use ($workspace, $collection, $request) {
            if ($id = $request->validated('default_template_id')) {
                $template = $workspace->articles()->whereKey($id)->where('is_template', true)->lockForUpdate()->firstOrFail();
                if ($template->template_collection_id !== null && $template->template_collection_id !== $collection->id) {
                    throw ValidationException::withMessages(['default_template_id' => __('collections.template_mismatch')]);
                }
            }
            $collection->update($request->validated());
        });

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
