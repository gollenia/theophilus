<?php

namespace App\Services;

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

    /** @var array<string,true> */
    private array $keys = [];

    /** @param list<array<string,mixed>> $fields */
    public function __construct(string $expression, array $fields)
    {
        $names = array_column(array_filter($fields, fn ($field) => $field['type'] === 'number'), 'key');
        try {
            $this->node = (new ExpressionLanguage)->parse($expression, $names)->getNodes();
        } catch (SyntaxError $e) {
            throw new InvalidFormula(FormulaError::Repeater, $e);
        }
        $this->inspect($this->node);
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
        if ($node instanceof ConstantNode && (is_int($node->attributes['value']) || is_float($node->attributes['value']))) {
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

    /** @param list<array<string,mixed>> $rows */
    public function aggregate(string $name, array $rows): int|float|null
    {
        $numbers = [];
        foreach ($rows as $row) {
            foreach ($this->keys as $key => $_) {
                if (! isset($row[$key])) {
                    continue 2;
                }
            }
            $numbers[] = $this->node->evaluate([], $row);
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
