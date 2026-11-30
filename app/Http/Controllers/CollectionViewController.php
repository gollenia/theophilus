<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateCollectionViewRequest;
use App\Models\Collection;
use App\Models\PropertyValue;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CollectionViewController extends Controller
{
    public function icon(Request $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate([
            'presentation_type' => ['required', 'in:table,cards,board,timeline,map'],
            'icon_type' => ['nullable', 'in:emoji,lucide', 'required_with:icon'],
            'icon' => ['nullable', 'string', 'max:255', 'required_with:icon_type'],
        ]);

        DB::transaction(function () use ($collection, $data): void {
            $view = $collection->views()->where('presentation_type', $data['presentation_type'])->whereNull('archived_at')->lockForUpdate()->firstOrFail();
            $settings = $view->settings ?? [];
            unset($settings['icon'], $settings['icon_type']);
            if (($data['icon'] ?? null) !== null) {
                $settings['icon'] = $data['icon'];
                $settings['icon_type'] = $data['icon_type'];
            }
            $view->update(['settings' => $settings]);
        });

        return response()->json(['ok' => true]);
    }

    public function rename(Request $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate(['presentation_type' => ['required', 'in:table,cards,board,timeline,map'], 'name' => ['required', 'string', 'max:255']]);
        $view = $collection->views()->where('presentation_type', $data['presentation_type'])->whereNull('archived_at')->firstOrFail();
        $view->update(['name' => $data['name']]);

        return response()->json($view);
    }

    public function destroy(Request $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate(['presentation_type' => ['required', 'in:cards,board,timeline,map']]);

        DB::transaction(function () use ($collection, $data): void {
            $collection->newQuery()->whereKey($collection->id)->lockForUpdate()->firstOrFail();
            $view = $collection->views()->where('presentation_type', $data['presentation_type'])->whereNull('archived_at')->firstOrFail();
            $view->update(['archived_at' => now()]);
        });

        return response()->json(['ok' => true]);
    }

    public function store(Request $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate(['presentation_type' => ['required', 'in:cards,board,timeline,map']]);
        $view = DB::transaction(function () use ($collection, $workspace, $data) {
            $collection->newQuery()->whereKey($collection->id)->lockForUpdate()->firstOrFail();

            $view = $collection->views()->firstOrCreate(
                ['presentation_type' => $data['presentation_type']],
                ['workspace_id' => $workspace->id, 'name' => match ($data['presentation_type']) {
                    'board' => 'Board', 'timeline' => 'Timeline', 'map' => 'Karte', default => 'Karten'
                }, 'query_definition' => ['sorts' => []]],
            );
            if ($view->archived_at !== null) {
                $view->update(['archived_at' => null]);
            }

            return $view;
        });

        return response()->json($view);
    }

    public function map(Request $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate(['property_id' => ['required', 'integer']]);
        abort_unless($collection->properties()->whereKey($data['property_id'])->where('type', 'location')->exists(), 422);

        $view = DB::transaction(function () use ($collection, $data) {
            $view = $collection->views()->where('presentation_type', 'map')->whereNull('archived_at')->lockForUpdate()->firstOrFail();
            $settings = $view->settings ?? [];
            $settings['property_id'] = (int) $data['property_id'];
            $view->update(['settings' => $settings]);

            return $view;
        });

        return response()->json($view);
    }

    public function timeline(Request $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate(['property_id' => ['required', 'integer']]);
        abort_unless($collection->properties()->whereKey($data['property_id'])->whereIn('type', ['date', 'number'])->exists(), 422);
        $view = DB::transaction(function () use ($collection, $data) {
            $view = $collection->views()->where('presentation_type', 'timeline')->whereNull('archived_at')->lockForUpdate()->firstOrFail();
            $settings = $view->settings ?? [];
            $settings['property_id'] = (int) $data['property_id'];
            $view->update(['settings' => $settings]);

            return $view;
        });

        return response()->json($view);
    }

    public function board(Request $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate(['property_id' => ['required', 'integer']]);
        abort_unless($collection->properties()->whereKey($data['property_id'])->where('type', 'select')->exists(), 422);
        $view = DB::transaction(function () use ($collection, $data) {
            $view = $collection->views()->where('presentation_type', 'board')->whereNull('archived_at')->lockForUpdate()->firstOrFail();
            $settings = $view->settings ?? [];
            $settings['property_id'] = (int) $data['property_id'];
            $settings['order'] = [];
            $view->update(['settings' => $settings]);

            return $view;
        });

        return response()->json($view);
    }

    public function move(Request $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate(['property_id' => ['required', 'integer'], 'article_id' => ['required', 'integer'], 'option_id' => ['nullable', 'integer'], 'order' => ['present', 'array'], 'order.*' => ['required', 'integer', 'distinct']]);
        DB::transaction(function () use ($collection, $data): void {
            $view = $collection->views()->where('presentation_type', 'board')->whereNull('archived_at')->lockForUpdate()->firstOrFail();
            abort_unless(($view->settings['property_id'] ?? null) === (int) $data['property_id'], 409);
            $property = $collection->properties()->whereKey($data['property_id'])->where('type', 'select')->firstOrFail();
            if (($data['option_id'] ?? null) !== null) {
                abort_unless($property->options()->whereKey($data['option_id'])->exists(), 422);
            }
            $article = $collection->articles()->whereKey($data['article_id'])->firstOrFail();
            $ids = collect($data['order'])->map(fn ($id) => (int) $id);
            abort_unless($ids->contains($article->id) && $collection->articles()->whereIn('id', $ids)->count() === $ids->count() && $collection->articles()->count() === $ids->count(), 422);
            $value = PropertyValue::query()->firstOrNew(['article_id' => $article->id, 'property_id' => $property->id]);
            $value->article_id = $article->id;
            $value->property_id = $property->id;
            $value->save();
            $value->options()->sync(isset($data['option_id']) ? [(int) $data['option_id']] : []);
            $settings = $view->settings ?? [];
            $settings['order'] = $ids->all();
            $view->update(['settings' => $settings]);
        });

        return response()->json(['ok' => true]);
    }

    public function update(UpdateCollectionViewRequest $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validated();
        $view = $collection->views()->where('presentation_type', 'table')->firstOrFail();
        if (array_key_exists('sorts', $data)) {
            abort_unless($collection->properties()->whereIn('id', collect($data['sorts'])->pluck('property_id'))->where('type', '!=', 'formula')->count() === count($data['sorts']), 422);
            $view->update(['query_definition' => ['sorts' => $data['sorts']]]);
        }
        if (array_key_exists('columns', $data)) {
            abort_unless($view->columns()->whereIn('property_id', $data['columns'])->count() === count($data['columns']), 422);
        }
        foreach ($data['columns'] ?? [] as $position => $propertyId) {
            $view->columns()->where('property_id', $propertyId)->update(['position' => $position]);
        }

        return response()->json($view->fresh(['columns.property.options']));
    }
}
