<?php

namespace App\Mcp\Support;

use Illuminate\Support\Str;
use InvalidArgumentException;
use JsonException;
use stdClass;

class InteractiveSpecValidator
{
    public function __construct(private InteractiveSchemaValidator $schema, private InteractiveExpressionValidator $expressions) {}

    /** @return array<string, mixed> */
    public function block(string $json): array
    {
        if (strlen($json) > 32000) {
            throw new InvalidArgumentException('Interactive spec is too large.');
        }
        try {
            $spec = json_decode($json, false, 32, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new InvalidArgumentException('Interactive spec must be valid JSON.');
        }
        $count = 0;
        if (! $this->safeStructure($spec, 0, $count)) {
            throw new InvalidArgumentException('Interactive spec is too complex or uses a reserved name.');
        }
        $this->schema->validate($spec);
        if (! $this->validSpec($spec)) {
            throw new InvalidArgumentException('Interactive spec has invalid bindings, expressions or element structure. Use get_interactive_catalog.');
        }

        return ['id' => (string) Str::uuid(), 'type' => 'interactive', 'schemaVersion' => 1, 'spec' => json_decode($json, true, 32, JSON_THROW_ON_ERROR), 'children' => [['text' => '']]];
    }

    private function safeStructure(mixed $value, int $depth, int &$count): bool
    {
        if (++$count > 3000 || $depth > 30) {
            return false;
        }
        if ($value instanceof stdClass || is_array($value)) {
            $children = $value instanceof stdClass ? get_object_vars($value) : $value;
            foreach ($children as $key => $child) {
                if (in_array($key, ['__proto__', 'constructor', 'prototype'], true) || ! $this->safeStructure($child, $depth + 1, $count)) {
                    return false;
                }
                if (is_string($child) && in_array($child, ['/constructor', '/prototype'], true)) {
                    return false;
                }
            }
        }

        return true;
    }

    private function validSpec(stdClass $spec): bool
    {
        $state = (array) $spec->state;
        $elements = (array) $spec->elements;
        if (count($state) > 20 || count($elements) > 32 || ! isset($elements[$spec->root])) {
            return false;
        }
        foreach ($state as $value) {
            if (is_array($value)) {
                foreach ($value as $row) {
                    if ($row instanceof stdClass && (count(get_object_vars($row)) === 0 || count(get_object_vars($row)) > 12)) {
                        return false;
                    }
                }
            }
        }
        $visited = [];

        return $this->visit($spec->root, $elements, $state, $visited, 0) && count($visited) === count($elements);
    }

    /**
     * @param  array<string, mixed>  $elements
     * @param  array<string, mixed>  $state
     * @param  array<string, bool>  $visited
     */
    private function visit(string $id, array $elements, array $state, array &$visited, int $depth): bool
    {
        if ($depth > 8 || isset($visited[$id]) || ! isset($elements[$id])) {
            return false;
        }
        $visited[$id] = true;
        $node = $elements[$id];
        if (in_array($node->type, ['Stack', 'Columns', 'Grid', 'Info'], true)) {
            foreach ($node->children as $child) {
                if (! $this->visit($child, $elements, $state, $visited, $depth + 1)) {
                    return false;
                }
            }

            return true;
        }
        $props = $node->props;
        $get = fn (string $path): mixed => $state[substr($path, 1)] ?? null;
        $numeric = fn (mixed $value): bool => $this->expressions->type($value, $state) === 'number';
        if (isset($node->visible)) {
            $visibility = $node->visible;
            if (isset($visibility->{'$state'}) && $this->scalarType($get($visibility->{'$state'})) !== $this->scalarType($visibility->eq)) {
                return false;
            }
            if (isset($visibility->{'$value'}) && $this->expressions->type($visibility->{'$value'}, $state) !== 'boolean') {
                return false;
            }
        }
        $options = [];
        if (isset($props->options)) {
            $options = array_map(fn ($option) => $option->value, $props->options);
            if (count(array_unique($options)) !== count($options)) {
                return false;
            }
        }
        switch ($node->type) {
            case 'Slider': case 'NumberInput':
                $current = $get($props->value->{'$bindState'});

                return $props->min < $props->max && (is_int($current) || is_float($current)) && $current >= $props->min && $current <= $props->max;
            case 'Switch': case 'Checkbox': return is_bool($get($props->checked->{'$bindState'}));
            case 'TextInput': case 'DateInput': case 'TextQuiz': case 'Cloze': return is_string($get($props->value->{'$bindState'}));
            case 'MultiQuiz':
                $current = $get($props->value->{'$bindState'});

                return is_array($current) && array_all($current, fn ($v) => is_string($v) && in_array($v, $options, true)) && count(array_unique($props->correct)) === count($props->correct) && array_all($props->correct, fn ($v) => in_array($v, $options, true));
            case 'Button': return $this->scalarType($get($props->target)) === $this->scalarType($props->value);
            case 'Select': case 'Quiz':
                $current = $get($props->value->{'$bindState'});

                return is_string($current) && ($current === '' || in_array($current, $options, true)) && ($node->type !== 'Quiz' || in_array($props->correct, $options, true));
            case 'Result': case 'Progress': return $numeric($props->value);
            case 'DynamicText': return in_array($this->expressions->type($props->value, $state), ['number', 'string', 'boolean'], true);
            case 'Chart': return array_all($props->points, fn ($point) => $numeric($point->value));
            case 'Scatter':
                $ids = array_map(fn ($point) => $point->id, $props->points);

                return count(array_unique($ids)) === count($ids) && array_all($props->points, fn ($point) => $numeric($point->x) && $numeric($point->y));
            case 'FunctionGraph':
                if ($props->min >= $props->max) {
                    return false;
                }
                try {
                    $expression = json_decode($props->expression, false, 32, JSON_THROW_ON_ERROR);
                } catch (JsonException) {
                    return false;
                }
                $count = 0;

                return $this->safeStructure($expression, 0, $count) && $this->schema->validExpression($expression) && $this->expressions->type($expression, [...$state, 'x' => 0]) === 'number';
            case 'Svg':
                $ids = array_map(fn ($shape) => $shape->id, $props->shapes);
                if (count(array_unique($ids)) !== count($ids)) {
                    return false;
                }
                foreach ($props->shapes as $shape) {
                    foreach ($shape as $key => $value) {
                        if (in_array($key, ['id', 'type', 'text'], true)) {
                            continue;
                        }
                        if ($key === 'points') {
                            if (! array_all($value, fn ($point) => $numeric($point->x) && $numeric($point->y))) {
                                return false;
                            }

                            continue;
                        }
                        if (in_array($key, ['fill', 'stroke'], true)) {
                            if (is_string($value)) {
                                if (! in_array($value, ['none', 'current', 'neutral', 'red', 'orange', 'amber', 'yellow', 'green', 'teal', 'sky', 'blue', 'indigo', 'violet', 'pink'], true)) {
                                    return false;
                                }
                            } elseif ($this->expressions->type($value, $state) !== 'string') {
                                return false;
                            }
                        } elseif (! $numeric($value)) {
                            return false;
                        }
                    }
                }

                return true;
            case 'DataTable':
                $rows = $get($props->rows->{'$state'} ?? $props->rows->{'$bindState'});
                $keys = array_map(fn ($column) => $column->key, $props->columns);

                return (! ($props->editable ?? false) || isset($props->rows->{'$bindState'})) && is_array($rows) && array_all($rows, fn ($row) => $row instanceof stdClass) && count(array_unique($keys)) === count($keys);
            case 'Repeat':
                $items = $get($props->items->{'$state'});

                return is_array($items) && array_all($items, fn ($value) => is_string($value) || is_int($value) || is_float($value));
            default: return true;
        }
    }

    private function scalarType(mixed $value): ?string
    {
        return match (true) {
            is_string($value) => 'string', is_bool($value) => 'boolean', is_int($value), is_float($value) => 'number', default => null
        };
    }
}
