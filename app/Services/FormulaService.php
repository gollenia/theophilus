<?php

namespace App\Services;

use App\Models\Article;
use App\Models\Collection;
use App\Models\Property;
use App\Services\Catalogs\CatalogRegistry;
use InvalidArgumentException;
use Symfony\Component\ExpressionLanguage\ExpressionLanguage;
use Symfony\Component\ExpressionLanguage\Node\ArgumentsNode;
use Symfony\Component\ExpressionLanguage\Node\BinaryNode;
use Symfony\Component\ExpressionLanguage\Node\ConditionalNode;
use Symfony\Component\ExpressionLanguage\Node\ConstantNode;
use Symfony\Component\ExpressionLanguage\Node\FunctionNode;
use Symfony\Component\ExpressionLanguage\Node\Node;
use Symfony\Component\ExpressionLanguage\Node\UnaryNode;
use Symfony\Component\ExpressionLanguage\ParsedExpression;
use Symfony\Component\ExpressionLanguage\SyntaxError;
use Throwable;

class FormulaService
{
    /**
     * References use prop(123) and has_value(123), where 123 is a property ID.
     * Returns the IDs for use with property_dependencies; no records are written.
     *
     * @return list<int>
     */
    public function validate(string $expression, Collection $collection): array
    {
        return array_keys($this->prepare($expression, $collection, $this->language())[0]);
    }

    /** @return array{array<int,Property>, array<int,array<string,RepeaterExpression>>, ParsedExpression} */
    private function prepare(string $expression, Collection $collection, ExpressionLanguage $language): array
    {
        if (strlen($expression) > 4096) {
            throw new InvalidFormula(FormulaError::TooLong);
        }
        try {
            $parsed = $language->parse($expression, []);
        } catch (SyntaxError $exception) {
            throw new InvalidFormula(FormulaError::Syntax, $exception);
        }

        $ids = [];
        $references = [];
        $this->inspect($parsed->getNodes(), $ids, $references);
        $ids = array_values(array_unique($ids));
        $properties = ($collection->relationLoaded('properties')
            ? $collection->properties->whereIn('id', $ids)
            : $collection->properties()->whereIn('id', $ids)->get())
            ->whereNotIn('type', ['formula', 'rollup', 'created_time', 'last_edited_time', 'word_count', 'reading_time'])->keyBy('id');
        if ($properties->count() !== count($ids)) {
            throw new InvalidFormula(FormulaError::Reference);
        }
        $plans = [];
        foreach ($references as [$id, $name, $expression]) {
            $property = $properties->get($id);
            if ($name === 'has_value') {
                continue;
            }
            if ($name === 'catalog') {
                if ($property->type !== 'catalog' || ! empty($property->configuration['multiple']) || ! in_array($expression, array_column(app(CatalogRegistry::class)->definition($collection->workspace_id, $property->configuration['catalog_id'])['fields'], 'key'), true)) {
                    throw new InvalidFormula(FormulaError::Reference);
                }

                continue;
            }
            $requiresRepeater = in_array($name, RepeaterExpression::FUNCTIONS, true);
            if ($requiresRepeater !== ($property->type === 'repeater')) {
                throw new InvalidFormula(FormulaError::Repeater);
            }
            if ($expression !== null) {
                $plans[$id][$expression] ??= new RepeaterExpression($expression, [...array_values($property->configuration['fields']), ...app(CatalogRegistry::class)->numbers($collection->workspace_id, $property->configuration['fields'])]);
            }
        }

        $inputs = [];
        foreach ($ids as $id) {
            $inputs[$id] = $properties->get($id);
        }

        return [$inputs, $plans, $parsed];
    }

    /** @param array<int, int> $propertyIds */
    public function remapReferences(string $expression, array $propertyIds): string
    {
        try {
            $node = $this->language()->parse($expression, [])->getNodes();
            $ids = [];
            $references = [];
            $this->inspect($node, $ids, $references);
            $remap = function (Node $current) use (&$remap, $propertyIds): void {
                if ($current instanceof FunctionNode && in_array($current->attributes['name'], ['prop', 'catalog', 'has_value', ...RepeaterExpression::FUNCTIONS], true)) {
                    $argument = array_values($current->nodes['arguments']->nodes)[0];
                    $id = $argument->attributes['value'];
                    if (! isset($propertyIds[$id])) {
                        throw new InvalidArgumentException('Eine referenzierte Property fehlt.');
                    }
                    $argument->attributes['value'] = $propertyIds[$id];
                }
                foreach ($current->nodes as $child) {
                    $remap($child);
                }
            };
            $remap($node);

            return $node->dump();
        } catch (Throwable $exception) {
            throw new InvalidArgumentException(__('collections.copy_formula'), 0, $exception);
        }
    }

    public function evaluate(string $expression, Collection $collection, Article $article): int|float|string|bool|null
    {
        if ($article->collection_id !== $collection->getKey()) {
            throw new InvalidArgumentException('The article does not belong to this collection.');
        }

        $language = $this->language();
        [$inputs, $plans, $parsed] = $this->prepare($expression, $collection, $language);

        return $this->calculate($language, $parsed, $this->resolveInputs($article, $inputs), $plans);
    }

    /**
     * @param  iterable<Article>  $articles
     * @return array<int, array{inputs: list<int>, instructions: mixed}>
     */
    public function populateResults(Collection $collection, iterable $articles, bool $includePreviews = false): array
    {
        $previews = [];
        $language = $this->language();
        $formulas = [];
        $inputs = [];
        $error = ['value' => null, 'error' => __('collections.calculation')];
        foreach ($collection->properties->where('type', 'formula') as $property) {
            $formulas[$property->id] = null;
            if (! $property->formula) {
                continue;
            }
            try {
                [$references, $plans, $parsed] = $this->prepare($property->formula->expression, $collection, $language);
                $formulas[$property->id] = [$parsed, $plans];
                $inputs += $references;
                if ($includePreviews && $references !== []) {
                    $instructions = $this->previewInstructions($parsed->getNodes(), $references, $plans);
                    if ($instructions !== null) {
                        $previews[$property->id] = ['inputs' => array_keys($references), 'instructions' => $instructions];
                    }
                }
            } catch (InvalidArgumentException) {
                // Invalid definitions affect this column only.
            }
        }

        app(CatalogRegistry::class)->preload($collection->workspace_id, $inputs);
        foreach ($articles as $article) {
            $results = [];
            $values = $inputs ? $this->resolveInputs($article, $inputs) : [];
            foreach ($formulas as $id => $formula) {
                $results[$id] = $error;
                if ($formula === null || $article->collection_id !== $collection->getKey()) {
                    continue;
                }
                try {
                    [$parsed, $plans] = $formula;
                    $results[$id] = ['value' => $this->calculate($language, $parsed, $values, $plans), 'error' => null];
                } catch (InvalidArgumentException) {
                    // A missing value or arithmetic error affects only this cell.
                }
            }
            $article->setAttribute('formula_results', $results);
        }

        return $previews;
    }

    /**
     * Only export checked operations with equivalent browser semantics. A null
     * instruction leaves the entire formula to the server.
     *
     * @param  array<int, Property>  $references
     * @param  array<int,array<string,RepeaterExpression>>  $plans
     */
    private function previewInstructions(Node $node, array $references, array $plans, int $depth = 0): mixed
    {
        if ($depth > 48) {
            return null;
        }
        if ($node instanceof ConstantNode) {
            return $node->attributes['value'];
        }
        if ($node instanceof FunctionNode) {
            $op = $node->attributes['name'];
            $children = array_values($node->nodes['arguments']->nodes);
            if ($op === 'catalog') {
                return [$op, $children[0]->attributes['value'], $children[1]->attributes['value']];
            }
            if (in_array($op, RepeaterExpression::FUNCTIONS, true)) {
                $id = $children[0]->attributes['value'];
                $operation = ['aggregate' => $op, 'property_id' => $id];
                if ($op === 'row_count') {
                    return $operation;
                }
                $plan = $plans[$id][$children[1]->attributes['value']]->preview();

                // Deep arithmetic remains server-only to keep the page serializable.
                return json_encode($plan, 0, 64) === false ? null : $operation + $plan;
            }
            if (in_array($op, ['prop', 'has_value'], true)) {
                $id = $children[0]->attributes['value'];
                $type = $references[$id]->type;

                return in_array($type, ['number', 'boolean', 'text', 'email', 'url', 'select', 'status', 'date', 'repeater', 'catalog'], true)
                    ? [$op, $id, $type] : null;
            }
            if (! in_array($op, ['avg', 'min', 'max', 'median'], true) || ! $children) {
                return null;
            }
        } elseif ($node instanceof ConditionalNode) {
            // The shorthand ternary shares its first node. Avoid expanding it twice.
            if ($node->nodes['expr1'] === $node->nodes['expr2']) {
                return null;
            }
            $op = 'if';
            $children = $node->nodes;
        } elseif ($node instanceof BinaryNode || $node instanceof UnaryNode) {
            $op = $node->attributes['operator'];
            if (! in_array($op, ['+', '-', '*', '/', '==', '!=', '<', '>', '<=', '>=', 'and', 'or', '!', 'not'], true)) {
                return null;
            }
            $children = $node->nodes;
        } else {
            return null;
        }

        $result = [$op];
        foreach ($children as $child) {
            $instruction = $this->previewInstructions($child, $references, $plans, $depth + 1);
            if ($instruction === null) {
                return null;
            }
            $result[] = $instruction;
        }

        return $result;
    }

    /**
     * @param  array<int, Property>  $properties
     * @return array<int, mixed>
     */
    private function resolveInputs(Article $article, array $properties): array
    {
        $values = ($article->relationLoaded('propertyValues')
            ? $article->propertyValues
            : $article->propertyValues()->whereIn('property_id', array_keys($properties))->with('options')->get()
        )->keyBy('property_id');
        $resolved = [];
        foreach ($properties as $property) {
            $value = $values->get($property->id);
            $resolved[$property->id] = match ($property->type) {
                'catalog' => ! empty($property->configuration['multiple'])
                    ? app(CatalogRegistry::class)->names($article->workspace_id, $property->configuration['catalog_id'], $value?->value_text)
                    : (isset($value->value_text) ? app(CatalogRegistry::class)->items($article->workspace_id, $property->configuration['catalog_id'])[$value->value_text] ?? null : null),
                'repeater' => app(CatalogRegistry::class)->rows($article->workspace_id, $property->configuration['fields'], json_decode($value->value_text ?? '[]', true)),
                'number' => $value?->value_number === null ? null : (float) $value->value_number,
                'boolean' => $value?->value_boolean,
                'date' => $value?->value_date?->format('Y-m-d'),
                'select', 'status' => $value?->options->first()?->label,
                'multi_select' => $value?->options->pluck('label')->all() ?: null,
                'relation' => ($article->relationLoaded('outgoingRelations') ? $article->outgoingRelations->where('property_id', $property->id)->isNotEmpty() : $article->outgoingRelations()->where('property_id', $property->id)->exists()) ? true : null,
                default => $value?->value_text,
            };
        }

        return $resolved;
    }

    /**
     * @param  array<int, mixed>  $values
     * @param  array<int,array<string,RepeaterExpression>>  $plans
     */
    private function calculate(ExpressionLanguage $language, ParsedExpression $parsed, array $values, array $plans): int|float|string|bool|null
    {
        try {
            $result = $language->evaluate($parsed, ['values' => $values, 'plans' => $plans]);
            if ($result === null && $plans !== []) {
                return null;
            }
            if (! is_int($result) && ! is_float($result) && ! is_string($result) && ! is_bool($result)) {
                throw new InvalidArgumentException('The formula must return a number, text or boolean.');
            }
            if (is_float($result) && ! is_finite($result)) {
                throw new InvalidArgumentException('The result must be finite.');
            }

            return $result;
        } catch (Throwable $exception) {
            throw new InvalidArgumentException('Formula evaluation failed: '.$exception->getMessage(), 0, $exception);
        }
    }

    private function language(): ExpressionLanguage
    {
        $language = new ExpressionLanguage;
        $compiler = static fn (...$args): string => throw new InvalidArgumentException('Compilation is not supported.');
        $language->register('catalog', $compiler, static function (array $context, int $id, string $key): mixed {
            return $context['values'][$id]['values'][$key] ?? throw new InvalidArgumentException('Missing catalog field');
        });
        $language->register('prop', $compiler, static function (array $context, int $id): mixed {
            $value = $context['values'][$id] ?? null;
            if ($value === null || $value === '') {
                throw new InvalidArgumentException('Property '.$id.' has no value.');
            }
            if (is_array($value) && isset($value['code'])) {
                return $value['name'];
            }
            if (is_array($value)) {
                throw new InvalidArgumentException('This property cannot be used as a scalar value.');
            }

            return $value;
        });
        $language->register('has_value', $compiler, static function (array $context, int $id): bool {
            $value = $context['values'][$id] ?? null;

            return $value !== null && $value !== '' && $value !== [];
        });
        foreach (RepeaterExpression::FUNCTIONS as $name) {
            $language->register($name, $compiler, static function (array $context, int $id, ?string $expression = null) use ($name): int|float|null {
                $rows = $context['values'][$id];

                return $name === 'row_count' ? count($rows) : $context['plans'][$id][$expression]->aggregate($name, $rows);
            });
        }
        foreach (['avg', 'median', 'min', 'max'] as $name) {
            $language->register($name, $compiler, static function (array $_, mixed ...$numbers) use ($name): int|float {
                if ($numbers === [] || array_any($numbers, static fn ($number) => ! is_int($number) && ! is_float($number))) {
                    throw new InvalidArgumentException('Aggregate functions require numbers.');
                }
                sort($numbers);
                $count = count($numbers);

                return match ($name) {
                    'avg' => array_sum($numbers) / $count,
                    'median' => $count % 2 ? $numbers[intdiv($count, 2)] : ($numbers[$count / 2 - 1] + $numbers[$count / 2]) / 2,
                    'min' => $numbers[0],
                    'max' => $numbers[$count - 1],
                };
            });
        }

        return $language;
    }

    /**
     * @param  list<int>  $ids
     * @param  list<array{int,string,?string}>  $references
     */
    private function inspect(Node $node, array &$ids, array &$references): void
    {
        if (! in_array($node::class, [ArgumentsNode::class, BinaryNode::class, ConditionalNode::class, ConstantNode::class, FunctionNode::class, UnaryNode::class], true)) {
            throw new InvalidFormula(FormulaError::Expression);
        }
        if ($node instanceof BinaryNode && ! in_array($node->attributes['operator'], ['+', '-', '*', '/', '%', '~', '==', '!=', '<', '>', '<=', '>=', 'and', 'or'], true)) {
            throw new InvalidFormula(FormulaError::Operator);
        }
        if ($node instanceof FunctionNode) {
            $name = $node->attributes['name'];
            if (! in_array($name, ['prop', 'catalog', 'has_value', ...RepeaterExpression::FUNCTIONS, 'avg', 'median', 'min', 'max'], true)) {
                throw new InvalidArgumentException('Unsupported function.');
            }
            if (in_array($name, ['prop', 'catalog', 'has_value', ...RepeaterExpression::FUNCTIONS], true)) {
                $args = array_values($node->nodes['arguments']->nodes);
                $hasExpression = $name === 'catalog' || in_array($name, RepeaterExpression::FUNCTIONS, true) && $name !== 'row_count';
                if (count($args) !== ($hasExpression ? 2 : 1) || ! $args[0] instanceof ConstantNode || ! is_int($args[0]->attributes['value']) || $args[0]->attributes['value'] < 1) {
                    throw new InvalidFormula(FormulaError::Literal);
                }
                if ($hasExpression && (! $args[1] instanceof ConstantNode || ! is_string($args[1]->attributes['value']))) {
                    throw new InvalidFormula(FormulaError::Repeater);
                }
                $ids[] = $args[0]->attributes['value'];
                $references[] = [$args[0]->attributes['value'], $name, $hasExpression ? $args[1]->attributes['value'] : null];
            }
            foreach ($node->nodes['arguments']->nodes as $argument) {
                $this->inspect($argument, $ids, $references);
            }

            return;
        }
        foreach ($node->nodes as $child) {
            $this->inspect($child, $ids, $references);
        }
    }
}
