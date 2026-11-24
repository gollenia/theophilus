<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateCollectionCellRequest;
use App\Models\Article;
use App\Models\Collection;
use App\Models\Property;
use App\Models\PropertyValue;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;

class CollectionCellController extends Controller
{
    public function update(UpdateCollectionCellRequest $request, Workspace $workspace, Collection $collection, Article $article, Property $property): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id && $article->collection_id === $collection->id && $property->collection_id === $collection->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $value = PropertyValue::query()->firstOrNew(['article_id' => $article->id, 'property_id' => $property->id]);
        $value->article_id = $article->id;
        $value->property_id = $property->id;
        $value->value_text = null;
        $value->value_number = null;
        $value->value_date = null;
        $value->value_boolean = null;
        match ($property->type) {
            'number' => $value->value_number = $request->input('value'),
            'date' => $value->value_date = $request->input('value'),
            'boolean' => $value->value_boolean = $request->boolean('value'),
            'select' => $this->storeSelectedOption($request, $property, $value),
            default => $value->value_text = $request->input('value'),
        };
        $value->save();
        if ($property->type === 'select') {
            $value->options()->sync($request->input('option_id') ? [$request->integer('option_id')] : []);
        }

        return response()->json($value->load('options'));
    }

    private function storeSelectedOption(UpdateCollectionCellRequest $request, Property $property, PropertyValue $value): void
    {
        $optionId = $request->integer('option_id');
        abort_if($optionId !== 0 && ! $property->options()->whereKey($optionId)->exists(), 422);
    }
}
