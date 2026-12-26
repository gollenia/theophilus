<?php

namespace App\Http\Controllers\Collection;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateCollectionViewRequest;
use App\Models\Collection;
use App\Models\PropertyValue;
use App\Models\Workspace;
use App\Services\UpdatePositions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CollectionViewController extends Controller
{
    public function icon(Request $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate([
            'presentation_type' => ['required', 'in:table,cards,board,timeline,map,calendar,gantt,list,dashboard,matching'],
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
        $data = $request->validate(['presentation_type' => ['required', 'in:table,cards,board,timeline,map,calendar,gantt,list,dashboard,matching'], 'name' => ['required', 'string', 'max:255']]);
        $view = $collection->views()->where('presentation_type', $data['presentation_type'])->whereNull('archived_at')->firstOrFail();
        $view->update(['name' => $data['name']]);

        return response()->json($view);
    }

    public function destroy(Request $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate(['presentation_type' => ['required', 'in:cards,board,timeline,map,calendar,gantt,list,dashboard,matching']]);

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
        $data = $request->validate(['presentation_type' => ['required', 'in:cards,board,timeline,map,calendar,gantt,list,dashboard,matching']]);
        $view = DB::transaction(function () use ($collection, $workspace, $data) {
            $collection->newQuery()->whereKey($collection->id)->lockForUpdate()->firstOrFail();

            $view = $collection->views()->firstOrCreate(
                ['presentation_type' => $data['presentation_type']],
                ['workspace_id' => $workspace->id, 'name' => match ($data['presentation_type']) {
                    'board' => 'Board', 'timeline' => 'Timeline', 'map' => __('collections.map'), 'calendar' => __('collections.calendar'), 'gantt' => 'Gantt', 'list' => __('collections.list'), 'dashboard' => __('collections.dashboard'), 'matching' => __('collections.matching'), default => __('collections.cards')
                }, 'query_definition' => ['sorts' => []]],
            );
            if ($view->archived_at !== null) {
                $view->update(['archived_at' => null]);
            }

            return $view;
        });

        return response()->json($view);
    }

    public function gantt(Request $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate([
            'start_property_id' => ['required_without_all:end_property_id,range_start,range_end,visible_months,initial_position', 'integer'],
            'end_property_id' => ['required_without_all:start_property_id,range_start,range_end,visible_months,initial_position', 'integer'],
            'range_start' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'range_end' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'visible_months' => ['sometimes', 'nullable', 'integer', 'in:1,3,6,12,120,1200,12000'],
            'initial_position' => ['sometimes', 'in:start,today'],
        ]);
        foreach (array_intersect_key($data, array_flip(['start_property_id', 'end_property_id'])) as $propertyId) {
            abort_unless($collection->properties()->whereKey($propertyId)->whereIn('type', ['date', 'historical_date'])->exists(), 422);
        }
        foreach (['start_property_id', 'end_property_id', 'visible_months'] as $field) {
            if (isset($data[$field])) {
                $data[$field] = (int) $data[$field];
            }
        }

        $view = DB::transaction(function () use ($collection, $data) {
            $view = $collection->views()->where('presentation_type', 'gantt')->whereNull('archived_at')->lockForUpdate()->firstOrFail();
            $settings = [...($view->settings ?? []), ...$data];
            if (($settings['range_start'] ?? null) && ($settings['range_end'] ?? null) && $settings['range_start'] > $settings['range_end']) {
                throw ValidationException::withMessages(['range_end' => __('collections.date_order')]);
            }
            $view->update(['settings' => $settings]);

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

    public function calendar(Request $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate(['property_id' => ['required', 'integer']]);
        abort_unless($collection->properties()->whereKey($data['property_id'])->where('type', 'date')->exists(), 422);

        $view = DB::transaction(function () use ($collection, $data) {
            $view = $collection->views()->where('presentation_type', 'calendar')->whereNull('archived_at')->lockForUpdate()->firstOrFail();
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
        $data = $request->validate(['property_id' => ['required', 'integer'], 'expected_column_order' => ['sometimes', 'array'], 'column_order' => ['sometimes', 'array'], 'column_order.*' => ['required', 'string', 'distinct']]);
        $property = $collection->properties()->whereKey($data['property_id'])->whereIn('type', ['select', 'status'])->first();
        abort_unless($property !== null, 422);
        if (array_key_exists('column_order', $data)) {
            $expected = $property->options()->pluck('id')->map(fn ($id) => 'option-'.$id)->push('unassigned')->sort()->values()->all();
            $actual = collect($request->array('column_order'))->sort()->values()->all();
            abort_unless($actual === $expected, 422);
        }
        $view = DB::transaction(function () use ($collection, $data) {
            $view = $collection->views()->where('presentation_type', 'board')->whereNull('archived_at')->lockForUpdate()->firstOrFail();
            $settings = $view->settings ?? [];
            if (array_key_exists('column_order', $data)) {
                abort_unless(($settings['property_id'] ?? null) === (int) $data['property_id'], 409);
                abort_unless(($settings['column_order'] ?? []) === ($data['expected_column_order'] ?? []), 409, __('collections.order_conflict'));
                $settings['column_order'] = $data['column_order'];
            } else {
                $settings['property_id'] = (int) $data['property_id'];
                $settings['order'] = [];
                unset($settings['column_order']);
            }
            $view->update(['settings' => $settings]);

            return $view;
        });

        return response()->json($view);
    }

    public function move(Request $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate(['property_id' => ['required', 'integer'], 'article_id' => ['required', 'integer'], 'revision' => ['required', 'integer', 'min:0'], 'option_id' => ['nullable', 'integer'], 'expected_order' => ['sometimes', 'array'], 'expected_order.*' => ['integer'], 'order' => ['present', 'array'], 'order.*' => ['required', 'integer', 'distinct']]);
        $order = $request->array('order');
        DB::transaction(function () use ($collection, $data, $order): void {
            $view = $collection->views()->where('presentation_type', 'board')->whereNull('archived_at')->lockForUpdate()->firstOrFail();
            abort_unless(($view->settings['property_id'] ?? null) === (int) $data['property_id'], 409);
            abort_unless(($view->settings['order'] ?? []) === ($data['expected_order'] ?? []), 409, __('collections.order_conflict'));
            $property = $collection->properties()->whereKey($data['property_id'])->whereIn('type', ['select', 'status'])->firstOrFail();
            if (($data['option_id'] ?? null) !== null) {
                abort_unless($property->options()->whereKey($data['option_id'])->exists(), 422);
            }
            $article = $collection->articles()->whereKey($data['article_id'])->lockForUpdate()->firstOrFail();
            $ids = collect($order)->map(fn ($id) => (int) $id);
            abort_unless($ids->contains($article->id) && $collection->articles()->whereIn('id', $ids)->count() === $ids->count() && $collection->articles()->count() === $ids->count(), 422);
            $value = PropertyValue::query()->firstOrNew(['article_id' => $article->id, 'property_id' => $property->id]);
            abort_unless((int) ($value->revision ?? 0) === (int) $data['revision'], 409, __('collections.changed'));
            $value->article_id = $article->id;
            $value->property_id = $property->id;
            $value->revision = (int) $data['revision'] + 1;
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

        return DB::transaction(function () use ($collection, $data, $request) {
            $view = $collection->views()->where('presentation_type', 'table')->lockForUpdate()->firstOrFail();
            if (isset($data['column_label'])) {
                $label = $data['column_label'];
                $column = $view->columns()->where('property_id', $label['property_id'])->firstOrFail();
                $column->update(['settings' => [...($column->settings ?? []), 'hide_name' => (bool) $label['hidden']]]);
            }
            $settings = $request->safe()->only(['title_column_name']);
            if (isset($data['column_width'])) {
                $width = $data['column_width'];
                if ((int) $width['property_id'] === 0) {
                    $settings['title_column_width'] = (int) $width['width'];
                } else {
                    $column = $view->columns()->where('property_id', $width['property_id'])->firstOrFail();
                    $column->update(['width' => $width['width']]);
                }
            }
            if ($settings !== []) {
                $view->update(['settings' => [...($view->settings ?? []), ...$settings]]);
            }
            if (array_key_exists('sorts', $data)) {
                $propertyIds = collect($request->array('sorts'))->pluck('property_id')->filter(fn ($id) => (int) $id !== 0);
                abort_unless($collection->properties()->whereIn('id', $propertyIds)->whereNotIn('type', ['formula', 'created_time', 'last_edited_time', 'word_count', 'reading_time'])->count() === $propertyIds->count(), 422);
                $view->update(['query_definition' => [...($view->query_definition ?? []), 'sorts' => $data['sorts']]]);
            }
            if (array_key_exists('columns', $data)) {
                $current = $view->columns()->whereNotNull('property_id')->orderBy('position')->orderBy('id')->pluck('id', 'property_id')->all();
                abort_unless(array_keys($current) === array_map('intval', $data['expected_columns']), 409, __('collections.order_conflict'));
                abort_unless(count($current) === count($data['columns']) && ! array_diff($data['columns'], array_keys($current)), 422);
                $positions = [];
                foreach ($data['columns'] as $position => $propertyId) {
                    $positions[$current[$propertyId]] = $position;
                }
                UpdatePositions::apply(DB::table('view_columns')->where('view_id', $view->id), $positions);
            }

            return response()->json($view->fresh(['columns.property.options']));
        });
    }
}
