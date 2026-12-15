<?php

namespace App\Mcp\Support;

use InvalidArgumentException;
use stdClass;

/** Validates the bounded draft-07 subset generated from the interactive Zod schema. */
class InteractiveSchemaValidator
{
    private int $steps = 0;

    private stdClass $root;

    public function __construct()
    {
        $schema = json_decode((string) file_get_contents(__DIR__.'/interactive-schema-v1.json'));
        if (! $schema instanceof stdClass) {
            throw new InvalidArgumentException('Interactive catalog schema is unavailable.');
        }
        $this->root = $schema;
    }

    public function schema(): stdClass
    {
        return $this->root;
    }

    public function validate(mixed $value): void
    {
        $this->steps = 0;
        if (! $this->matches($value, $this->root)) {
            throw new InvalidArgumentException('Interactive spec does not match the catalog schema. Use get_interactive_catalog for the supported format.');
        }
    }

    public function validExpression(mixed $value): bool
    {
        $this->steps = 0;

        return $this->matches($value, $this->root->definitions->__schema0);
    }

    private function matches(mixed $value, stdClass|bool $schema): bool
    {
        if (++$this->steps > 500000) {
            throw new InvalidArgumentException('Interactive spec is too complex.');
        }
        if (is_bool($schema)) {
            return $schema;
        }
        $allowed = ['$schema', '$ref', 'definitions', 'type', 'anyOf', 'oneOf', 'allOf', 'properties', 'additionalProperties', 'required', 'propertyNames', 'items', 'additionalItems', 'minItems', 'maxItems', 'minLength', 'maxLength', 'pattern', 'const', 'enum', 'minimum', 'maximum', 'exclusiveMinimum'];
        if (array_diff(array_keys(get_object_vars($schema)), $allowed)) {
            return false;
        }
        if (isset($schema->{'$ref'})) {
            if ($schema->{'$ref'} !== '#/definitions/__schema0' || ! isset($this->root->definitions->__schema0)) {
                return false;
            }
            if (! $this->matches($value, $this->root->definitions->__schema0)) {
                return false;
            }
        }
        foreach ($schema->allOf ?? [] as $part) {
            if (! $this->matches($value, $part)) {
                return false;
            }
        }
        if (isset($schema->anyOf) && ! $this->any($value, $schema->anyOf)) {
            return false;
        }
        if (isset($schema->oneOf)) {
            $matches = 0;
            foreach ($schema->oneOf as $part) {
                $matches += (int) $this->matches($value, $part);
            }
            if ($matches !== 1) {
                return false;
            }
        }
        if (property_exists($schema, 'const') && $schema->const !== $value) {
            return false;
        }
        if (isset($schema->enum) && ! in_array($value, $schema->enum, true)) {
            return false;
        }
        if (isset($schema->type) && ! $this->typeMatches($value, $schema->type)) {
            return false;
        }
        if (is_string($value)) {
            $length = intdiv(strlen(mb_convert_encoding($value, 'UTF-16LE', 'UTF-8')), 2);
            if (($schema->minLength ?? 0) > $length || (isset($schema->maxLength) && $length > $schema->maxLength)) {
                return false;
            }
            if (isset($schema->pattern) && preg_match('~'.$schema->pattern.'~u', $value) !== 1) {
                return false;
            }
        }
        if (is_int($value) || is_float($value)) {
            if (! is_finite((float) $value)
                || (isset($schema->minimum) && $value < $schema->minimum)
                || (isset($schema->maximum) && $value > $schema->maximum)
                || (isset($schema->exclusiveMinimum) && $value <= $schema->exclusiveMinimum)) {
                return false;
            }
        }
        if (is_array($value) && (! array_is_list($value) || ! $this->arrayMatches($value, $schema))) {
            return false;
        }
        if ($value instanceof stdClass && ! $this->objectMatches($value, $schema)) {
            return false;
        }

        return true;
    }

    /** @param list<stdClass> $schemas */
    private function any(mixed $value, array $schemas): bool
    {
        foreach ($schemas as $part) {
            if ($this->matches($value, $part)) {
                return true;
            }
        }

        return false;
    }

    private function typeMatches(mixed $value, string $type): bool
    {
        return match ($type) {
            'object' => $value instanceof stdClass,
            'array' => is_array($value),
            'string' => is_string($value),
            'boolean' => is_bool($value),
            'number' => is_int($value) || is_float($value),
            'integer' => is_int($value) || (is_float($value) && is_finite($value) && floor($value) === $value),
            'null' => $value === null,
            default => false,
        };
    }

    /** @param list<mixed> $values */
    private function arrayMatches(array $values, stdClass $schema): bool
    {
        if (count($values) < ($schema->minItems ?? 0) || (isset($schema->maxItems) && count($values) > $schema->maxItems)) {
            return false;
        }
        if (! isset($schema->items)) {
            return true;
        }
        foreach ($values as $index => $value) {
            $itemSchema = is_array($schema->items) ? ($schema->items[$index] ?? ($schema->additionalItems ?? true)) : $schema->items;
            if (! $this->matches($value, $itemSchema)) {
                return false;
            }
        }

        return true;
    }

    private function objectMatches(stdClass $value, stdClass $schema): bool
    {
        $properties = get_object_vars($value);
        foreach ($schema->required ?? [] as $name) {
            if (! array_key_exists($name, $properties)) {
                return false;
            }
        }
        foreach ($properties as $name => $item) {
            if (isset($schema->propertyNames) && ! $this->matches($name, $schema->propertyNames)) {
                return false;
            }
            $propertySchema = $schema->properties->{$name} ?? $schema->additionalProperties ?? true;
            if (! $this->matches($item, $propertySchema)) {
                return false;
            }
        }

        return true;
    }
}
