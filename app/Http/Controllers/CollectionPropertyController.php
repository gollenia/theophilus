<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreCollectionPropertyRequest;
use App\Http\Requests\UpdateCollectionPropertyIconRequest;
use App\Http\Requests\UpdateCollectionPropertyRequest;
use App\Models\Collection;
use App\Models\Property;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CollectionPropertyController extends Controller
{
    public function update(UpdateCollectionPropertyRequest $request, Workspace $workspace, Collection $collection, Property $property): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id && $property->collection_id === $collection->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $property->update($request->validated());

        return response()->json($property);
    }

    public function updateIcon(UpdateCollectionPropertyIconRequest $request, Workspace $workspace, Collection $collection, Property $property): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id && $property->collection_id === $collection->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);

        $property->update([
            'configuration' => [
                ...($property->configuration ?? []),
                'icon_type' => $request->string('icon_type')->toString(),
                'icon' => $request->string('icon')->toString(),
            ],
        ]);

        return response()->json($property);
    }

    public function store(StoreCollectionPropertyRequest $request, Workspace $workspace, Collection $collection): RedirectResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        DB::transaction(function () use ($collection, $request): void {
            $property = $collection->properties()->create([
                'name' => $request->string('name')->toString(),
                'key' => Str::slug($request->string('name')->toString()).'-'.Str::lower(Str::random(6)),
                'type' => $request->string('type')->toString(),
                'position' => $collection->properties()->count(),
            ]);

            foreach ($request->input('options', []) as $position => $label) {
                $property->options()->create(['value' => Str::slug($label), 'label' => $label, 'position' => $position]);
            }

            $collection->views()->where('presentation_type', 'table')->each(function ($view) use ($property): void {
                $view->columns()->create(['property_id' => $property->id, 'position' => $view->columns()->count()]);
            });
        });

        return back();
    }
}
