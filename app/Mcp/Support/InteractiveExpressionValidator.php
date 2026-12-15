<?php

namespace App\Mcp\Support;

use stdClass;

class InteractiveExpressionValidator
{
    /** @param array<string, mixed> $state */
    public function type(mixed $expression, array $state, int $depth = 0): ?string
    {
        if ($depth > 8) {
            return null;
        }
        if (is_int($expression) || is_float($expression)) {
            return 'number';
        }
        if (is_string($expression)) {
            return 'string';
        }
        if (is_bool($expression)) {
            return 'boolean';
        }
        if (! $expression instanceof stdClass) {
            return null;
        }
        if (isset($expression->{'$state'})) {
            $key = substr($expression->{'$state'}, 1);
            if (in_array($key, ['constructor', 'prototype'], true) || ! array_key_exists($key, $state)) {
                return null;
            }
            $value = $state[$key];
            if (is_int($value) || is_float($value)) {
                return 'number';
            }
            if (is_string($value)) {
                return 'string';
            }
            if (is_bool($value)) {
                return 'boolean';
            }
            if (is_array($value) && array_all($value, fn ($v) => is_int($v) || is_float($v))) {
                return 'numberArray';
            }

            return null;
        }
        $operation = $expression->{'$computed'} ?? '';
        $args = $expression->args ?? null;
        if (! $args instanceof stdClass || ! property_exists($args, 'value')) {
            return null;
        }
        $value = $this->type($args->value, $state, $depth + 1);
        if ($operation === 'if') {
            if ($value !== 'boolean' || ! isset($args->whenTrue, $args->whenFalse)) {
                return null;
            }
            $left = $this->type($args->whenTrue, $state, $depth + 1);

            return $left !== null && $left === $this->type($args->whenFalse, $state, $depth + 1) ? $left : null;
        }
        if (in_array($operation, ['sum', 'average'], true)) {
            return $value === 'numberArray' ? 'number' : null;
        }
        if ($operation === 'not') {
            return $value === 'boolean' ? 'boolean' : null;
        }
        if (in_array($operation, ['sqrt', 'log', 'log10', 'exp', 'sin', 'cos', 'tan', 'abs'], true)) {
            return $value === 'number' ? 'number' : null;
        }
        if (! property_exists($args, 'factor')) {
            return null;
        }
        $factor = $this->type($args->factor, $state, $depth + 1);
        if (in_array($operation, ['and', 'or'], true)) {
            return $value === 'boolean' && $factor === 'boolean' ? 'boolean' : null;
        }
        if (in_array($operation, ['equal', 'notEqual'], true)) {
            return $value !== null && $value === $factor && $value !== 'numberArray' ? 'boolean' : null;
        }
        if (in_array($operation, ['less', 'lessEqual', 'greater', 'greaterEqual'], true)) {
            return $value === 'number' && $factor === 'number' ? 'boolean' : null;
        }
        if (in_array($operation, ['add', 'subtract', 'multiply', 'divide', 'percent', 'pow', 'min', 'max', 'mod', 'round'], true)) {
            return $value === 'number' && $factor === 'number' ? 'number' : null;
        }

        return null;
    }
}
