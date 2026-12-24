<?php

namespace App\Services;

use Symfony\Component\ExpressionLanguage\Exception\DivisionByZeroError;
use Symfony\Component\ExpressionLanguage\ExpressionLanguage;
use Symfony\Component\ExpressionLanguage\Node\BinaryNode;
use Symfony\Component\ExpressionLanguage\Node\ConstantNode;
use Symfony\Component\ExpressionLanguage\Node\NameNode;
use Symfony\Component\ExpressionLanguage\Node\Node;
use Symfony\Component\ExpressionLanguage\Node\UnaryNode;
use Symfony\Component\ExpressionLanguage\SyntaxError;

/** Only numeric field names, constants and basic arithmetic are valid within a row. */
final class RepeaterExpression
{
    public const FUNCTIONS = ['row_count', 'row_sum', 'row_max', 'row_min', 'row_avg'];

    private Node $node;

    /** @var array<string,self> */
    private array $computed = [];

    /** @var array<string,true> */
    private array $keys = [];

    /** @param list<array<string,mixed>> $fields */
    public function __construct(string $expression, array $fields)
    {
        $numbers = array_values(array_filter($fields, fn ($field) => $field['type'] === 'number'));
        $formulas = array_filter($fields, fn ($field) => $field['type'] === 'formula');
        $names = array_column([...$numbers, ...$formulas], 'key');
        try {
            $this->node = (new ExpressionLanguage)->parse($expression, $names)->getNodes();
        } catch (SyntaxError $e) {
            throw new InvalidFormula(FormulaError::Repeater, $e);
        }
        $this->inspect($this->node);
        foreach ($formulas as $field) {
            if (isset($this->keys[$field['key']])) {
                $this->computed[$field['key']] = new self($field['expression'], $numbers);
            }
        }
        if (! $this->keys) {
            throw new InvalidFormula(FormulaError::Repeater);
        }
    }

    private function inspect(Node $node): void
    {
        if ($node instanceof NameNode) {
            $this->keys[$node->attributes['name']] = true;

            return;
        }
        if ($node instanceof ConstantNode && (is_int($node->attributes['value']) || (is_float($node->attributes['value']) && is_finite($node->attributes['value'])))) {
            return;
        }
        if (! (($node instanceof BinaryNode && in_array($node->attributes['operator'], ['+', '-', '*', '/'], true))
            || ($node instanceof UnaryNode && in_array($node->attributes['operator'], ['+', '-'], true)))) {
            throw new InvalidFormula(FormulaError::Repeater);
        }
        foreach ($node->nodes as $child) {
            $this->inspect($child);
        }
    }

    /**
     * Export only checked arithmetic for live previews.
     *
     * @return array<mixed>|string|int|float
     */
    public function instructions(?Node $node = null): array|string|int|float
    {
        $node ??= $this->node;
        if ($node instanceof NameNode) {
            return $node->attributes['name'];
        }
        if ($node instanceof ConstantNode) {
            return $node->attributes['value'];
        }
        if ($node instanceof UnaryNode) {
            return [$node->attributes['operator'], 0, $this->instructions($node->nodes['node'])];
        }

        return [$node->attributes['operator'], $this->instructions($node->nodes['left']), $this->instructions($node->nodes['right'])];
    }

    /** @return array{expression: mixed, computed: array<string, mixed>} */
    public function preview(): array
    {
        return [
            'expression' => $this->instructions(),
            'computed' => array_map(static fn (self $field) => $field->instructions(), $this->computed),
        ];
    }

    /** @param array<string,mixed> $row */
    private function calculate(array $row): int|float|null
    {
        foreach ($this->keys as $key => $_) {
            if (isset($this->computed[$key])) {
                $row[$key] = $this->computed[$key]->calculate($row);
            }
            if (! isset($row[$key])) {
                return null;
            }
        }
        try {
            $number = $this->node->evaluate([], $row);
        } catch (DivisionByZeroError) {
            return null;
        }

        return is_finite($number) ? $number : null;
    }

    /** @param list<array<string,mixed>> $rows */
    public function aggregate(string $name, array $rows): int|float|null
    {
        $numbers = [];
        foreach ($rows as $row) {
            $number = $this->calculate($row);
            if ($number !== null) {
                $numbers[] = $number;
            }
        }
        if ($numbers === []) {
            return $name === 'row_sum' ? 0 : null;
        }

        return match ($name) {
            'row_sum' => array_sum($numbers),
            'row_max' => max($numbers),
            'row_min' => min($numbers),
            'row_avg' => array_sum($numbers) / count($numbers),
            default => throw new InvalidFormula(FormulaError::Repeater),
        };
    }
}
