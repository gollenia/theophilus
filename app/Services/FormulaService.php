<?php

namespace App\Services;

use App\Models\Article;
use App\Models\Collection;
use InvalidArgumentException;
use Symfony\Component\ExpressionLanguage\ExpressionLanguage;
use Symfony\Component\ExpressionLanguage\Node\ArgumentsNode;
use Symfony\Component\ExpressionLanguage\Node\BinaryNode;
use Symfony\Component\ExpressionLanguage\Node\ConditionalNode;
use Symfony\Component\ExpressionLanguage\Node\ConstantNode;
use Symfony\Component\ExpressionLanguage\Node\FunctionNode;
use Symfony\Component\ExpressionLanguage\Node\Node;
use Symfony\Component\ExpressionLanguage\Node\UnaryNode;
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
        return $this->prepare($expression, $collection)[0];
    }

    /** @return array{list<int>, array<int,array<string,RepeaterExpression>>} */
    private function prepare(string $expression, Collection $collection): array
    {
        if (strlen($expression) > 4096) {
            throw new InvalidFormula(FormulaError::TooLong);
        }
        try {
            $node = $this->language()->parse($expression, [])->getNodes();
        } catch (SyntaxError $exception) {
            throw new InvalidFormula(FormulaError::Syntax, $exception);
        }

        $ids = [];
        $references = [];
        $this->inspect($node, $ids, $references);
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
            $requiresRepeater = in_array($name, RepeaterExpression::FUNCTIONS, true);
            if ($requiresRepeater !== ($property->type === 'repeater')) {
                throw new InvalidFormula(FormulaError::Repeater);
            }
            if ($expression !== null) {
                $plans[$id][$expression] ??= new RepeaterExpression($expression, $property->configuration['fields']);
            }
        }

        return [$ids, $plans];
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
                if ($current instanceof FunctionNode && in_array($current->attributes['name'], ['prop', 'has_value', ...RepeaterExpression::FUNCTIONS], true)) {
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

        [$ids, $plans] = $this->prepare($expression, $collection);
        $properties = ($collection->relationLoaded('properties') ? $collection->properties->whereIn('id', $ids) : $collection->properties()->whereIn('id', $ids)->get())->keyBy('id');
        $values = ($article->relationLoaded('propertyValues') ? $article->propertyValues->whereIn('property_id', $ids) : $article->propertyValues()->whereIn('property_id', $ids)->with('options')->get())->keyBy('property_id');
        $resolved = [];
        foreach ($properties as $property) {
            $value = $values->get($property->id);
            $resolved[$property->id] = match ($property->type) {
                'repeater' => json_decode($value->value_text ?? '[]', true),
                'number' => $value?->value_number === null ? null : (float) $value->value_number,
                'boolean' => $value?->value_boolean,
                'date' => $value?->value_date?->format('Y-m-d'),
                'select', 'status' => $value?->options->first()?->label,
                'multi_select' => $value?->options->pluck('label')->all() ?: null,
                'relation' => ($article->relationLoaded('outgoingRelations') ? $article->outgoingRelations->where('property_id', $property->id)->isNotEmpty() : $article->outgoingRelations()->where('property_id', $property->id)->exists()) ? true : null,
                default => $value?->value_text,
            };
        }

        try {
            $result = $this->language($resolved, $plans)->evaluate($expression);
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

    /**
     * @param  array<int, mixed>  $values
     * @param  array<int,array<string,RepeaterExpression>>  $plans
     */
    private function language(array $values = [], array $plans = []): ExpressionLanguage
    {
        $language = new ExpressionLanguage;
        $compiler = static fn (...$args): string => throw new InvalidArgumentException('Compilation is not supported.');
        $language->register('prop', $compiler, static function (array $_, int $id) use ($values): mixed {
            $value = $values[$id] ?? null;
            if ($value === null || $value === '') {
                throw new InvalidArgumentException('Property '.$id.' has no value.');
            }
            if (is_array($value)) {
                throw new InvalidArgumentException('This property cannot be used as a scalar value.');
            }

            return $value;
        });
        $language->register('has_value', $compiler, static fn (array $_, int $id): bool => isset($values[$id]) && $values[$id] !== '' && $values[$id] !== []);
        foreach (RepeaterExpression::FUNCTIONS as $name) {
            $language->register($name, $compiler, static function (array $_, int $id, ?string $expression = null) use ($name, $values, $plans): int|float|null {
                return $name === 'row_count' ? count($values[$id]) : $plans[$id][$expression]->aggregate($name, $values[$id]);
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
            if (! in_array($name, ['prop', 'has_value', ...RepeaterExpression::FUNCTIONS, 'avg', 'median', 'min', 'max'], true)) {
                throw new InvalidArgumentException('Unsupported function.');
            }
            if (in_array($name, ['prop', 'has_value', ...RepeaterExpression::FUNCTIONS], true)) {
                $args = array_values($node->nodes['arguments']->nodes);
                $hasExpression = in_array($name, RepeaterExpression::FUNCTIONS, true) && $name !== 'row_count';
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
