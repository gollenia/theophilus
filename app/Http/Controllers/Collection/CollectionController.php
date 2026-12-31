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
use App\Services\SidebarData;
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
        abort_unless(app(SidebarData::class)->member($workspace), 403);

        $partial = request()->header('X-Inertia-Partial-Component') === 'collections/show' && request()->header('X-Inertia');
        $only = $partial ? array_values(array_filter(explode(',', request()->header('X-Inertia-Partial-Data', '')))) : [];
        $except = $partial ? explode(',', request()->header('X-Inertia-Partial-Except', '')) : [];
        $requested = array_map(fn ($key) => explode('.', $key)[0], $only);
        $needsRows = (! $only || in_array('entries', $requested, true)) && ! in_array('entries', $except, true);
        $entriesOnly = $needsRows && $only === ['entries'];
        $meta = [];
        if (! $entriesOnly) {
            $views = $collection->views()->whereIn('presentation_type', ['table', 'cards', 'board', 'timeline', 'map', 'calendar', 'gantt', 'list', 'dashboard', 'matching'])->whereNull('archived_at')->get(['id', 'presentation_type', 'name', 'settings']);
            $availableViews = $views->pluck('presentation_type')->unique()->values();
            $viewNames = $views->pluck('name', 'presentation_type');
            $viewIcons = $views->mapWithKeys(fn ($item): array => [$item->presentation_type => ['icon' => $item->settings['icon'] ?? null, 'icon_type' => $item->settings['icon_type'] ?? null]]);
            $meta = [
                'workspace' => fn () => app(SidebarData::class)->summary($workspace),
                'collection' => $collection->only(['id', 'name', 'description', 'icon', 'icon_type', 'icon_color', 'updated_at', 'default_template_id']),
                'boardView' => $views->firstWhere('presentation_type', 'board')?->only(['id', 'settings']),
                'timelineView' => $views->firstWhere('presentation_type', 'timeline')?->only(['id', 'settings']),
                'mapView' => $views->firstWhere('presentation_type', 'map')?->only(['id', 'settings']),
                'calendarView' => $views->firstWhere('presentation_type', 'calendar')?->only(['id', 'settings']),
                'matchingView' => fn () => $availableViews->contains('matching') ? [
                    'view' => $views->firstWhere('presentation_type', 'matching')?->only(['id', 'settings']),
                    'user' => request()->user()->id,
                    'sources' => $this->matchingSources($workspace, $collection, app(CatalogRegistry::class)),
                ] : null,
                'ganttView' => $views->firstWhere('presentation_type', 'gantt')?->only(['id', 'settings']),
                'availableViews' => $availableViews,
                'viewNames' => $viewNames,
                'viewIcons' => $viewIcons,
                ...app(SidebarData::class)->navigation($workspace),
                'workspaces' => fn () => app(SidebarData::class)->summaries(),
            ];
            if ($only && ! $needsRows && ! array_intersect($requested, ['view', 'properties', 'cardProperties', 'formulaProperties', 'catalogs'])) {
                return Inertia::render('collections/show', $meta);
            }
        }
        $view = $collection->views()->where('presentation_type', 'table')->firstOrFail();
        $collection->load($entriesOnly ? ['properties.formula'] : ['properties.options', 'properties.formula']);
        $rows = collect();
        if ($needsRows) {
            $sorts = $view->query_definition['sorts'] ?? [];
            $entries = $collection->articles();
            $entries->select(['articles.id', 'workspace_id', 'collection_id', 'public_uuid', 'title', 'icon', 'icon_type', 'icon_color', 'cover_image_path', 'cover_focus_x', 'cover_focus_y', 'created_at', 'updated_at'])
                ->with(['propertyValues.options', 'propertyValues.person:id,name', 'outgoingRelations.targetArticle:id,title']);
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

            if ($entriesOnly) {
                $formulaService->populateResults($collection, $rows);

                return Inertia::render('collections/show', ['entries' => $rows]);
            }
        }
        $previews = $formulaService->populateResults($collection, $rows, includePreviews: true);
        $catalogs = fn () => app(CatalogRegistry::class)->forEntries($workspace, $collection->properties, $rows);
        $view->load('columns');
        $byId = $collection->properties->keyBy('id');
        foreach ($view->columns as $column) {
            $column->setRelation('property', $byId->get($column->property_id));
            if (isset($previews[$column->property_id])) {
                $column->property->formula?->setAttribute('preview', $previews[$column->property_id]);
            }
        }
        if ($collection->properties->contains('type', 'person')) {
            $people = $workspace->members()->orderBy('name')->get(['users.id', 'users.name']);
            $collection->properties->where('type', 'person')->each(fn ($property) => $property->setAttribute('people', $people));
        }

        return Inertia::render('collections/show', [
            ...$meta,
            'view' => $view,
            'catalogs' => $catalogs,
            'properties' => $view->columns->sortBy('position')->pluck('property')->filter()->values(),
            'cardProperties' => $collection->properties->sortBy('position')->values(),
            'formulaProperties' => $collection->properties->whereNotIn('type', ['formula', 'rollup', 'created_time', 'last_edited_time', 'word_count', 'reading_time'])->values(),
            'entries' => $rows,
        ]);
    }

    /** @return list<array{id: int, name: string, catalogs: list<string>}> */
    private function matchingSources(Workspace $workspace, Collection $collection, CatalogRegistry $registry): array
    {
        $collection->loadMissing('properties');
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
}
