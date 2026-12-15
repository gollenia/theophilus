<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use App\Models\Article;
use App\Models\Collection;
use App\Models\Property;
use App\Services\FormulaService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use InvalidArgumentException;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsOpenWorld;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('read_document')]
#[Description('Read a document the signed-in user may view. Content is returned as paginated Plate blocks with their annotations.')]
#[IsReadOnly]
#[IsOpenWorld(false)]
class ReadDocument extends Tool
{
    public function handle(Request $request, Access $access, FormulaService $formulas): Response
    {
        $data = $request->validate(['document_id' => ['required', 'integer', 'min:1'], 'offset' => ['sometimes', 'integer', 'min:0', 'max:100000']]);
        $user = $access->user($request);
        $article = Article::query()->whereKey($data['document_id'])->first();
        if (! $user || ! $article || ! $article->workspace()->where('mcp_read_enabled', true)->exists() || Gate::forUser($user)->denies('view', $article)) {
            return Response::error('Document not found or access denied.');
        }
        $document = $article->document()->first();
        $content = $document === null ? [] : ($document->getAttribute('content') ?? []);
        if (! is_array($content)) {
            return Response::error('Document content is invalid.');
        }
        $offset = (int) ($data['offset'] ?? 0);
        $blocks = array_slice($content, $offset, 50);
        $blockIds = [];
        array_walk_recursive($blocks, function ($value, $key) use (&$blockIds): void {
            if ($key === 'id' && is_string($value)) {
                $blockIds[] = $value;
            }
        });
        $annotations = $article->comments()->whereNotNull('annotation_color')->whereIn('block_id', $blockIds)
            ->orderBy('id')->get(['id', 'block_id', 'body', 'annotation_color']);
        $collections = [];
        $properties = [];
        $relations = [];
        if ($access->workspace($user, $article->workspace_id)) {
            $collection = $article->collection()->where('workspace_id', $article->workspace_id)->first();
            if ($collection) {
                $collection->load(['properties.formula']);
                $article->load(['propertyValues.options', 'propertyValues.person:id,name']);
                $collections[] = $collection->only(['id', 'name']);
                $targets = $article->outgoingRelations()->with(['targetArticle.workspace', 'property'])->orderBy('position')->get();
                $relations = $targets->filter(fn ($relation) => $relation->targetArticle
                    && $relation->targetArticle->workspace?->mcp_read_enabled
                    && Gate::forUser($user)->allows('view', $relation->targetArticle))
                    ->map(fn ($relation) => [
                        'property_id' => $relation->property_id,
                        'property_name' => $relation->property?->name,
                        'document' => $relation->targetArticle->only(['id', 'title', 'workspace_id', 'public_id']),
                    ])->values()->all();
                $properties = $collection->properties->sortBy('position')->map(function (Property $property) use ($article, $collection, $document, $content, $relations, $formulas): array {
                    $stored = $article->propertyValues->firstWhere('property_id', $property->id);
                    $value = match ($property->type) {
                        'number', 'rating', 'duration' => $stored?->value_number === null ? null : (float) $stored->value_number,
                        'boolean' => $stored?->value_boolean,
                        'date' => $stored?->value_date?->format('Y-m-d'),
                        'historical_date' => $stored?->value_text === null ? null : json_decode($stored->value_text, true),
                        'select', 'status' => $stored?->options->first()?->only(['id', 'label', 'value']),
                        'multi_select' => $stored?->options->map->only(['id', 'label', 'value'])->all() ?? [],
                        'person' => $stored?->person?->only(['id', 'name']),
                        'location' => $stored ? ['label' => $stored->value_text, 'latitude' => $stored->latitude, 'longitude' => $stored->longitude] : null,
                        'relation' => collect($relations)->where('property_id', $property->id)->pluck('document')->values()->all(),
                        'created_time' => $article->created_at,
                        'last_edited_time' => collect([$article->updated_at, $document?->updated_at, ...$article->propertyValues->pluck('updated_at')])->filter()->max(),
                        'word_count', 'reading_time' => $this->documentStatistics($content)[$property->type],
                        'formula' => $this->formulaValue($formulas, $property, $collection, $article),
                        'rollup' => null,
                        default => $stored?->value_text,
                    };

                    return [...$property->only(['id', 'key', 'name', 'type']), 'value' => $value, 'value_available' => $property->type !== 'rollup'];
                })->values()->all();
            }
        }

        return Response::json([
            'id' => $article->id, 'title' => $article->title, 'workspace_id' => $article->workspace_id,
            'icon' => $article->icon, 'icon_type' => $article->icon_type,
            'content_version' => $document === null ? 1 : $document->getAttribute('content_version'),
            'blocks' => $blocks, 'annotations' => $annotations,
            'collections' => $collections, 'properties' => $properties, 'relations' => $relations,
            'next_offset' => $offset + count($blocks) < count($content) ? $offset + count($blocks) : null,
        ]);
    }

    private function formulaValue(FormulaService $formulas, Property $property, Collection $collection, Article $article): int|float|string|bool|null
    {
        try {
            return $property->formula ? $formulas->evaluate($property->formula->expression, $collection, $article) : null;
        } catch (InvalidArgumentException) {
            return null;
        }
    }

    /** @param array<array-key, mixed> $content
     * @return array{word_count: int, reading_time: int}
     */
    private function documentStatistics(array $content): array
    {
        $text = function (array $nodes) use (&$text): string {
            $result = '';
            foreach ($nodes as $node) {
                if (! is_array($node)) {
                    continue;
                }
                if (isset($node['text']) && is_string($node['text'])) {
                    $result .= $node['text'];
                } elseif (isset($node['children']) && is_array($node['children'])) {
                    $inner = $text($node['children']);
                    $result .= in_array($node['type'] ?? null, ['a', 'link', 'mention', 'block_reference', 'inline_equation'], true) ? $inner : ' '.$inner.' ';
                }
            }

            return $result;
        };
        $count = preg_match_all('/[\p{L}\p{N}]+(?:[\x{27}\x{2019}-][\p{L}\p{N}]+)*/u', $text($content));
        $words = $count === false ? 0 : $count;

        return ['word_count' => $words, 'reading_time' => (int) ceil($words / 200)];
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'document_id' => $schema->integer()->min(1)->required()->description('Document ID.'),
            'offset' => $schema->integer()->min(0)->max(100000)->default(0)->description('Block offset for paginated content.'),
        ];
    }
}
