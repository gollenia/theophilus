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
        try {
            if (strlen($expression) > 4096) {
                throw new InvalidArgumentException('The formula is too long.');
            }
            $language = $this->language();
            $node = $language->parse($expression, [])->getNodes();
            $ids = [];
            $this->inspect($node, $ids);
            $ids = array_values(array_unique($ids));
            $count = $collection->relationLoaded('properties')
                ? $collection->properties->whereIn('id', $ids)->whereNotIn('type', ['formula', 'rollup', 'created_time', 'last_edited_time', 'word_count', 'reading_time'])->count()
                : $collection->properties()->whereIn('id', $ids)->whereNotIn('type', ['formula', 'rollup', 'created_time', 'last_edited_time', 'word_count', 'reading_time'])->count();
            if ($count !== count($ids)) {
                throw new InvalidArgumentException('A referenced property is invalid or belongs to another collection.');
            }

            return $ids;
        } catch (Throwable $exception) {
            throw new InvalidArgumentException('Invalid formula: '.$exception->getMessage(), 0, $exception);
        }
    }

    /** @param array<int, int> $propertyIds */
    public function remapReferences(string $expression, array $propertyIds): string
    {
        try {
            $node = $this->language()->parse($expression, [])->getNodes();
            $ids = [];
            $this->inspect($node, $ids);
            $remap = function (Node $current) use (&$remap, $propertyIds): void {
                if ($current instanceof FunctionNode && in_array($current->attributes['name'], ['prop', 'has_value'], true)) {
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
            throw new InvalidArgumentException('Die Formel konnte nicht kopiert werden: '.$exception->getMessage(), 0, $exception);
        }
    }

    public function evaluate(string $expression, Collection $collection, Article $article): int|float|string|bool
    {
        if ($article->collection_id !== $collection->getKey()) {
            throw new InvalidArgumentException('The article does not belong to this collection.');
        }

        $ids = $this->validate($expression, $collection);
        $properties = ($collection->relationLoaded('properties') ? $collection->properties->whereIn('id', $ids) : $collection->properties()->whereIn('id', $ids)->get())->keyBy('id');
        $values = ($article->relationLoaded('propertyValues') ? $article->propertyValues->whereIn('property_id', $ids) : $article->propertyValues()->whereIn('property_id', $ids)->with('options')->get())->keyBy('property_id');
        $resolved = [];
        foreach ($properties as $property) {
            $value = $values->get($property->id);
            $resolved[$property->id] = match ($property->type) {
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
            $result = $this->language($resolved)->evaluate($expression);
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

    /** @param array<int, mixed> $values */
    private function language(array $values = []): ExpressionLanguage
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

    /** @param list<int> $ids */
    private function inspect(Node $node, array &$ids): void
    {
        if (! in_array($node::class, [ArgumentsNode::class, BinaryNode::class, ConditionalNode::class, ConstantNode::class, FunctionNode::class, UnaryNode::class], true)) {
            throw new InvalidArgumentException('Unsupported expression.');
        }
        if ($node instanceof BinaryNode && ! in_array($node->attributes['operator'], ['+', '-', '*', '/', '%', '~', '==', '!=', '<', '>', '<=', '>=', 'and', 'or'], true)) {
            throw new InvalidArgumentException('Unsupported operator.');
        }
        if ($node instanceof FunctionNode) {
            $name = $node->attributes['name'];
            if (! in_array($name, ['prop', 'has_value', 'avg', 'median', 'min', 'max'], true)) {
                throw new InvalidArgumentException('Unsupported function.');
            }
            if (in_array($name, ['prop', 'has_value'], true)) {
                $args = array_values($node->nodes['arguments']->nodes);
                if (count($args) !== 1 || ! $args[0] instanceof ConstantNode || ! is_int($args[0]->attributes['value']) || $args[0]->attributes['value'] < 1) {
                    throw new InvalidArgumentException('Property references require a literal positive ID.');
                }
                $ids[] = $args[0]->attributes['value'];
            }
            foreach ($node->nodes['arguments']->nodes as $argument) {
                $this->inspect($argument, $ids);
            }

            return;
        }
        foreach ($node->nodes as $child) {
            $this->inspect($child, $ids);
        }
    }
}
