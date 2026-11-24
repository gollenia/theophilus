<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateCollectionViewRequest;
use App\Models\Collection;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;

class CollectionViewController extends Controller
{
    public function update(UpdateCollectionViewRequest $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validated();
        $view = $collection->views()->where('presentation_type', 'table')->firstOrFail();
        if (array_key_exists('sorts', $data)) {
            abort_unless($collection->properties()->whereIn('id', collect($data['sorts'])->pluck('property_id'))->count() === count($data['sorts']), 422);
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
