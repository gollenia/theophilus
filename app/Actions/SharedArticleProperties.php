<?php

namespace App\Actions;

use App\Models\Article;
use App\Models\Tag;
use App\Models\TagLink;
use App\Services\Catalogs\CatalogRegistry;
use App\Services\FormulaService;
use App\Services\RepeaterExpression;
use Illuminate\Support\Arr;

final class SharedArticleProperties
{
    public function __construct(private CatalogRegistry $registry, private FormulaService $formulas) {}

    /** @param array<mixed> $nodes
     * @return list<array<string,mixed>>
     */
    public static function blocks(array $nodes): array
    {
        $blocks = [];
        foreach ($nodes as $node) {
            if (! is_array($node)) {
                continue;
            }
            if (($node['type'] ?? null) === 'property_block' && is_int($node['propertyId'] ?? null)) {
                $blocks[] = Arr::only($node, ['propertyId', 'display', 'hiddenFields', 'calculation', 'calculationField', 'operandPropertyId', 'operation']);
            }
            if (is_array($node['children'] ?? null)) {
                array_push($blocks, ...self::blocks($node['children']));
            }
        }

        return $blocks;
    }

    /** @param array<mixed> $content
     * @return array<string,mixed>|null
     */
    public function handle(Article $article, array $content, bool $all): ?array
    {
        if (! $article->collection_id) {
            return null;
        }
        $blocks = collect(self::blocks($content))->groupBy('propertyId');
        if (! $all && $blocks->isEmpty()) {
            return null;
        }

        $workspace = $article->workspace_id;
        $collection = $article->collection()->where('workspace_id', $workspace)->with('properties.formula')->first();
        if (! $collection) {
            return null;
        }

        // Never attach unfiltered relations or calculation inputs to the Inertia article.
        $entry = clone $article;
        $entry->load(['propertyValues.options', 'propertyValues.person:id,name', 'outgoingRelations.targetArticle:id,title,workspace_id']);
        $selected = $collection->properties->filter(fn ($p) => $all || $blocks->has($p->id));
        foreach ($selected->where('type', 'repeater') as $repeater) {
            foreach ($blocks->get($repeater->id, []) as $block) {
                if (($block['calculation'] ?? false) !== true || ! in_array($block['display'] ?? '', ['list', 'table'], true)) {
                    continue;
                }
                $field = array_column($repeater->configuration['fields'] ?? [], null, 'key')[$block['calculationField'] ?? ''] ?? null;
                if (($field['type'] ?? null) !== 'number' || in_array($field['key'], (array) ($block['hiddenFields'] ?? []), true) || ! in_array($block['operation'] ?? null, ['scale', 'multiply', 'divide', 'add', 'subtract'], true)) {
                    continue;
                }
                $operand = $collection->properties->first(fn ($p) => $p->type === 'number' && $p->id === ($block['operandPropertyId'] ?? null));
                if ($operand && ! $selected->contains($operand)) {
                    $selected->push($operand);
                }
            }
        }
        $this->registry->preload($workspace, $selected);
        if ($selected->contains('type', 'formula')) {
            $this->formulas->populateResults($collection, [$entry]);
        }
        $properties = $values = $catalogs = $tags = [];
        $stored = $entry->propertyValues->keyBy('property_id');
        foreach ($selected->sortBy('position') as $property) {
            $id = $property->id;
            $uses = $blocks->get($id, collect());
            $config = Arr::only($property->configuration ?? [], ['unit', 'decimal_places', 'multiple', 'catalog_id', 'preview']);
            $value = $stored->get($id);
            $text = $value?->value_text;
            if ($property->type === 'repeater') {
                $fields = $property->configuration['fields'] ?? [];
                // A field may be visible in one block and hidden in another.
                $visible = array_values(array_filter($fields, function ($field) use ($all, $uses, $config) {
                    if ($all) {
                        return true;
                    }
                    foreach ($uses as $use) {
                        if (in_array($use['display'] ?? '', ['list', 'table'], true)) {
                            if (! in_array($field['key'], (array) ($use['hiddenFields'] ?? []), true)) {
                                return true;
                            }
                        } elseif (($config['preview']['mode'] ?? 'compact') === 'compact' || ($config['preview']['field'] ?? null) === $field['key']) {
                            return true;
                        }
                    }

                    return false;
                }));
                $rows = json_decode($text ?? '[]', true) ?: [];
                if (! $all && ($config['preview']['mode'] ?? 'compact') === 'compact' && ! $uses->contains(fn ($use) => in_array($use['display'] ?? '', ['list', 'table'], true))) {
                    // Compact previews show two rows and the total count.
                    $rows = array_map(fn ($row, $index) => $index < 2 ? $row : [], $rows, array_keys($rows));
                }
                $keys = [];
                $inputs = null;
                foreach ($visible as &$field) {
                    $key = $field['key'];
                    $keys[] = $key;
                    if (! empty($field['variable_unit'])) {
                        $keys[] = '_unit_'.$key;
                    }
                    if ($field['type'] === 'catalog') {
                        $this->addItems($workspace, $catalogs, $field['catalog_id'], array_column($rows, $key));
                    }
                    if ($field['type'] === 'formula') {
                        // Keep live scaling for arithmetic on visible fields only.
                        if (isset($field['instructions']) && self::visibleInputs($field['instructions'], array_column($visible, 'key'))) {
                            unset($field['expression']);

                            continue;
                        }
                        $plan = new RepeaterExpression($field['expression'], array_values([...array_filter($fields, fn ($f) => $f['type'] === 'number'), ...$this->registry->numbers($workspace, $fields)]));
                        $inputs ??= $this->registry->rows($workspace, $fields, $rows);
                        foreach ($inputs as $index => $row) {
                            $rows[$index][$key] = $plan->calculate($row);
                        }
                        $field['instructions'] = $key;
                    }
                    unset($field['options'], $field['expression']);
                }
                unset($field);
                $config['fields'] = $visible;
                $text = json_encode(array_map(fn ($row) => (object) Arr::only($row, $keys), $rows), JSON_THROW_ON_ERROR);
            } elseif ($property->type === 'catalog') {
                $this->addItems($workspace, $catalogs, $config['catalog_id'], CatalogRegistry::selection($text), $uses->contains('display', 'details'));
            } elseif ($property->type === 'tags') {
                $tags = Tag::query()->whereNull('user_id')->where(fn ($q) => $q->whereNull('workspace_id')->orWhere('workspace_id', $workspace))
                    ->whereIn('id', TagLink::query()->select('tag_id')->where('article_id', $article->id)->where('kind', 'article'))->pluck('name')->all();
            }
            $properties[] = $property->only(['id', 'name', 'type']) + ['configuration' => $config];
            if ($value) {
                $values[] = $value->only(['property_id', 'value_number', 'value_boolean', 'value_date', 'value_datetime']) + [
                    'value_text' => $text,
                    'person' => $value->person?->only('name'),
                    'options' => $value->options->map(fn ($option) => $option->only(['id', 'label', 'color']))->all(),
                ];
            }
        }
        $ids = $selected->modelKeys();
        $relations = $entry->outgoingRelations->filter(fn ($r) => in_array($r->property_id, $ids, true) && $r->targetArticle?->workspace_id === $workspace)
            ->values()->map(fn ($r) => $r->only(['property_id', 'target_article_id']) + ['target_article' => $r->targetArticle?->only('title')]);

        return [
            'shared' => true, 'showProperties' => $all, 'canEdit' => false, 'sharedTags' => $tags,
            'properties' => $properties, 'catalogs' => $catalogs,
            'entry' => ['id' => $article->id, 'property_values' => $values, 'outgoing_relations' => $relations,
                'formula_results' => Arr::only($entry->getAttribute('formula_results') ?? [], $ids),
                'created_at' => $selected->contains('type', 'created_time') ? $article->created_at : null,
                'updated_at' => $selected->contains('type', 'last_edited_time') ? collect([$article->updated_at, $article->document->updated_at ?? null, $entry->propertyValues->max('updated_at')])->max() : null,
            ],
        ];
    }

    /** @param list<string> $keys */
    private static function visibleInputs(mixed $expression, array $keys): bool
    {
        if (is_array($expression)) {
            return self::visibleInputs($expression[1], $keys) && self::visibleInputs($expression[2], $keys);
        }

        return ! is_string($expression) || in_array($expression, $keys, true);
    }

    /** @param array<string,mixed> $catalogs
     * @param  array<mixed>  $ids
     */
    private function addItems(int $workspace, array &$catalogs, string $code, array $ids, bool $details = false): void
    {
        $items = $this->registry->items($workspace, $code);
        $catalogs[$code] ??= ['code' => $code, 'fields' => [], 'items' => []];
        if ($details) {
            $catalogs[$code]['fields'] = $this->registry->definition($workspace, $code)['fields'];
        }
        foreach ($ids as $id) {
            if (! isset($items[$id]) || (! $details && isset($catalogs[$code]['items'][$id]))) {
                continue;
            }
            $item = $items[$id];
            $catalogs[$code]['items'][$id] = Arr::only($item, ['code', 'name', 'icon', 'image', 'deleted']) + [
                'values' => $details ? Arr::only($item['values'], array_column($catalogs[$code]['fields'], 'key')) : [],
            ];
        }
    }
}
