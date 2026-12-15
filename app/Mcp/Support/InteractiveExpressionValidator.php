<?php

namespace App\Mcp\Support;

use JsonException;
use stdClass;

class InteractiveExpressionValidator
{
    public function __construct(private InteractiveSchemaValidator $schema) {}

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

            if (is_array($value) && array_all($value, fn ($v) => is_string($v))) {
                return 'stringArray';
            }

            return null;
        }
        $operation = $expression->{'$computed'} ?? '';
        if (in_array($operation, ['pi', 'e'], true)) {
            return 'number';
        }
        $args = $expression->args ?? null;
        if (! $args instanceof stdClass || ! property_exists($args, 'value')) {
            return null;
        }
        $value = $this->type($args->value, $state, $depth + 1);
        if (in_array($operation, ['map', 'filter', 'reduce'], true)) {
            if (! in_array($value, ['numberArray', 'stringArray'], true) || ! is_string($args->expression ?? null)) {
                return null;
            }
            $body = $this->arrayBody($args->expression);
            if ($body === null) {
                return null;
            }
            $contextType = isset($args->context) ? $this->type($args->context, $state, $depth + 1) : null;
            if (isset($args->context) && ! in_array($contextType, ['number', 'string', 'boolean'], true)) {
                return null;
            }
            if ($operation === 'reduce' && (! isset($args->initial) || $this->type($args->initial, $state, $depth + 1) !== 'number')) {
                return null;
            }
            $scope = ['item' => $value === 'numberArray' ? 0 : '', 'index' => 0];
            if ($operation === 'reduce') {
                $scope['acc'] = 0;
            }
            if ($contextType !== null) {
                $scope['context'] = match ($contextType) {
                    'number' => 0, 'string' => '', default => false
                };
            }
            $bodyType = $this->type($body, $scope, $depth + 1);
            if ($operation === 'filter') {
                return $bodyType === 'boolean' ? $value : null;
            }
            if ($operation === 'reduce') {
                return $bodyType === 'number' ? 'number' : null;
            }

            return match ($bodyType) {
                'number' => 'numberArray', 'string' => 'stringArray', default => null
            };
        }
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
        if ($operation === 'random') {
            return $value === 'number' ? 'number' : null;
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
        if ($operation === 'range') {
            return $value === 'number' && $factor === 'number' ? 'numberArray' : null;
        }
        if (in_array($operation, ['and', 'or'], true)) {
            return $value === 'boolean' && $factor === 'boolean' ? 'boolean' : null;
        }
        if (in_array($operation, ['equal', 'notEqual'], true)) {
            return $value !== null && $value === $factor && ! in_array($value, ['numberArray', 'stringArray'], true) ? 'boolean' : null;
        }
        if (in_array($operation, ['less', 'lessEqual', 'greater', 'greaterEqual'], true)) {
            return $value === 'number' && $factor === 'number' ? 'boolean' : null;
        }
        if (in_array($operation, ['add', 'subtract', 'multiply', 'divide', 'percent', 'pow', 'min', 'max', 'mod', 'round'], true)) {
            return $value === 'number' && $factor === 'number' ? 'number' : null;
        }

        return null;
    }

    private function arrayBody(string $source): mixed
    {
        try {
            $body = json_decode($source, false, 32, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return null;
        }
        $count = 0;
        if (! $this->safeArrayBody($body, 0, $count) || ! $this->schema->validExpression($body)) {
            return null;
        }

        return $body;
    }

    private function safeArrayBody(mixed $value, int $depth, int &$count): bool
    {
        if (++$count > 256 || $depth > 24) {
            return false;
        }
        if ($value instanceof stdClass && in_array($value->{'$computed'} ?? null, ['map', 'filter', 'reduce'], true)) {
            return false;
        }
        $children = $value instanceof stdClass ? get_object_vars($value) : (is_array($value) ? $value : []);
        foreach ($children as $child) {
            if (! $this->safeArrayBody($child, $depth + 1, $count)) {
                return false;
            }
        }

        return true;
    }
}
