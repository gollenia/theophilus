<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use App\Models\Article;
use App\Models\Collection;
use App\Models\Property;
use App\Models\PropertyValue;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsOpenWorld;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('read_collection')]
#[Description('Read a collection, its properties, and a page of entries with stored property values. Use read_document to read an entry document. Formula, rollup, and relation values are not included.')]
#[IsReadOnly]
#[IsOpenWorld(false)]
class ReadCollection extends Tool
{
    public function handle(Request $request, Access $access): Response
    {
        $data = $request->validate(['collection_id' => ['required', 'integer', 'min:1'], 'page' => ['sometimes', 'integer', 'min:1', 'max:10000']]);
        $user = $access->user($request);
        $collection = $user ? Collection::query()->whereKey($data['collection_id'])->whereHas('workspace', fn ($query) => $query->where('mcp_read_enabled', true)->whereHas('members', fn ($members) => $members->whereKey($user->id)))->first() : null;
        if (! $collection) {
            return Response::error('Collection not found or access denied.');
        }

        $properties = $collection->properties()->with('options')->orderBy('position')->orderBy('id')->get();
        $page = (int) ($data['page'] ?? 1);
        $rows = $collection->articles()->where('workspace_id', $collection->workspace_id)->where('is_template', false)
            ->with(['propertyValues' => fn ($query) => $query->whereIn('property_id', $properties->modelKeys()), 'propertyValues.options', 'propertyValues.person:id,name'])
            ->orderBy('id')->simplePaginate(50, ['id', 'title', 'updated_at'], 'page', $page);

        return Response::json([
            'collection' => $collection->only(['id', 'workspace_id', 'name', 'description', 'archived_at']),
            'properties' => $properties->map(fn (Property $property) => [
                ...$property->only(['id', 'key', 'name', 'type', 'is_required']),
                'options' => $property->options->map(fn ($option) => $option->only(['id', 'value', 'label', 'is_archived']))->all(),
            ])->all(),
            'entries' => collect($rows->items())->map(fn (Article $article) => [
                ...$article->only(['id', 'title', 'updated_at']),
                'values' => $article->propertyValues->map(fn (PropertyValue $value) => [
                    ...$value->only(['property_id', 'value_text', 'value_number', 'value_boolean', 'value_date', 'value_datetime', 'value_user_id']),
                    'person' => $value->person?->only(['id', 'name']),
                    'options' => $value->options->map(fn ($option) => $option->only(['id', 'value', 'label']))->all(),
                ])->all(),
            ])->all(),
            'next_page' => $rows->hasMorePages() ? $page + 1 : null,
        ]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'collection_id' => $schema->integer()->min(1)->required()->description('Collection ID from list_collections.'),
            'page' => $schema->integer()->min(1)->max(10000)->default(1)->description('Page number.'),
        ];
    }
}
