<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreCollectionRequest;
use App\Models\Article;
use App\Models\Collection;
use App\Models\Property;
use App\Models\PropertyOption;
use App\Models\PropertyValue;
use App\Models\Workspace;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class CollectionController extends Controller
{
    public function show(Workspace $workspace, Collection $collection): Response
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless(request()->user()->workspaces()->whereKey($workspace->id)->exists(), 403);

        $view = $collection->views()->where('presentation_type', 'table')->with(['columns.property.options'])->firstOrFail();
        $sorts = $view->query_definition['sorts'] ?? [];
        $entries = $collection->articles()->with(['propertyValues.options', 'outgoingRelations.targetArticle']);

        foreach ($sorts as $sort) {
            $property = $collection->properties()->find($sort['property_id'] ?? null);
            if (! $property instanceof Property) {
                continue;
            }

            if ($property->type === 'select') {
                $entries->orderBy(
                    PropertyOption::query()
                        ->select('property_options.position')
                        ->join('property_value_options', 'property_value_options.property_option_id', '=', 'property_options.id')
                        ->join('property_values', 'property_values.id', '=', 'property_value_options.property_value_id')
                        ->whereColumn('property_values.article_id', 'articles.id')
                        ->where('property_options.property_id', $property->id),
                    $sort['direction'] === 'desc' ? 'desc' : 'asc',
                );

                continue;
            }

            $column = match ($property->type) {
                'number' => 'value_number',
                'date' => 'value_date',
                'boolean' => 'value_boolean',
                default => 'value_text',
            };
            $entries->orderBy(
                PropertyValue::query()
                    ->select($column)
                    ->whereColumn('property_values.article_id', 'articles.id')
                    ->where('property_id', $property->id),
                $sort['direction'] === 'desc' ? 'desc' : 'asc',
            );
        }

        if ($sorts === []) {
            $entries->orderBy('articles.created_at')->orderBy('articles.id');
        }

        return Inertia::render('collections/show', [
            'workspace' => $this->workspaceSummary($workspace),
            'collection' => $collection->only(['id', 'name', 'description', 'icon', 'icon_type']),
            'view' => $view,
            'properties' => $view->columns->sortBy('position')->pluck('property')->filter()->values(),
            'entries' => $entries->get(),
            'articles' => $workspace->navigationTree(),
            'workspaces' => request()->user()->workspaces()->orderBy('name')
                ->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type'])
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

    /** @return array{id: int, name: string, slug: string, icon: string|null, icon_type: string|null, role: string} */
    private function workspaceSummary(Workspace $workspace): array
    {
        return [
            'id' => $workspace->id,
            'name' => $workspace->name,
            'slug' => $workspace->slug,
            'icon' => $workspace->icon,
            'icon_type' => $workspace->icon_type,
            'role' => $workspace->pivot?->role ?? request()->user()->workspaces()->whereKey($workspace->id)->value('workspace_user.role'),
        ];
    }
}
