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
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CollectionPropertyController extends Controller
{
    public function update(UpdateCollectionPropertyRequest $request, Workspace $workspace, Collection $collection, Property $property): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id && $property->collection_id === $collection->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validated();
        DB::transaction(function () use ($property, $data): void {
            $property->update(['name' => $data['name']]);
            if (! array_key_exists('options', $data)) {
                return;
            }
            abort_unless(in_array($property->type, ['select', 'multi_select'], true), 422);
            $ids = collect($data['options'])->pluck('id')->filter()->values();
            abort_unless($property->options()->whereIn('id', $ids)->count() === $ids->count(), 422);
            $property->options()->whereNotIn('id', $ids)->delete();
            foreach ($data['options'] as $position => $option) {
                if (! empty($option['id'])) {
                    $property->options()->whereKey($option['id'])->update(['label' => $option['label'], 'color' => $option['color'] ?? null, 'position' => $position]);
                } else {
                    $property->options()->create(['value' => Str::uuid()->toString(), 'label' => $option['label'], 'color' => $option['color'] ?? null, 'position' => $position]);
                }
            }
        });

        return response()->json($property->load('options'));
    }

    public function storeOption(Request $request, Workspace $workspace, Collection $collection, Property $property): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id && $property->collection_id === $collection->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        abort_unless($property->type === 'multi_select', 422);
        $data = $request->validate(['label' => ['required', 'string', 'max:255', Rule::unique('property_options', 'label')->where('property_id', $property->id)]]);
        $option = $property->options()->create(['label' => $data['label'], 'value' => Str::uuid()->toString(), 'position' => $property->options()->count()]);

        return response()->json($option, 201);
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
                $property->options()->create(['value' => Str::slug($label), 'label' => $label, 'color' => $request->input('option_colors.'.$position), 'position' => $position]);
            }

            $collection->views()->where('presentation_type', 'table')->each(function ($view) use ($property): void {
                $view->columns()->create(['property_id' => $property->id, 'position' => $view->columns()->count()]);
            });
        });

        return back();
    }
}
