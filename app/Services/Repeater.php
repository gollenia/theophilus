<?php

namespace App\Services;

use App\Models\Property;
use Illuminate\Validation\ValidationException;

final class Repeater
{
    /** @return array<string, list<string>> */
    public static function rules(bool $repeater, bool $creating): array
    {
        if (! $repeater) {
            return ['fields' => ['missing']];
        }

        return [
            'fields' => [$creating ? 'required' : 'sometimes', 'array', 'list', 'min:1', 'max:24'],
            'fields.*' => ['array:key,label,type,options'],
            'fields.*.key' => ['required', 'string', 'distinct', 'regex:/^[a-z][a-z0-9_]{0,47}$/D', 'not_in:true,false,null,and,or,not,in,matches,contains,constructor,prototype'],
            'fields.*.label' => ['required', 'string', 'max:100', 'distinct:ignore_case'],
            'fields.*.type' => ['required', 'in:text,number,boolean,date,select'],
            'fields.*.options' => ['required_if:fields.*.type,select', 'exclude_unless:fields.*.type,select', 'array', 'list', 'min:1', 'max:100'],
            'fields.*.options.*' => ['required', 'string', 'max:100'],
        ];
    }

    /** @param list<array<string,mixed>> $fields */
    public static function checkFields(array $fields): void
    {
        foreach ($fields as $field) {
            $options = $field['options'] ?? [];
            if (count($options) !== count(array_unique($options))) {
                throw ValidationException::withMessages(['fields' => __('collections.repeater_fields')]);
            }
        }
    }

    /** @param list<array<string,mixed>> $fields */
    public static function encode(mixed $rows, array $fields): ?string
    {
        if ($rows === null || $rows === []) {
            return null;
        }
        $columns = array_column($fields, null, 'key');
        $invalid = fn () => ValidationException::withMessages(['value' => __('collections.repeater_rows')]);
        if (! is_array($rows) || ! array_is_list($rows) || count($rows) > 500) {
            throw $invalid();
        }
        foreach ($rows as $row) {
            if (! is_array($row) || ! array_filter($row, fn ($v) => $v !== null && $v !== '')) {
                throw $invalid();
            }
            foreach ($row as $key => $value) {
                if (! isset($columns[$key])) {
                    throw $invalid();
                }
                if ($value === null) {
                    continue;
                }
                $valid = match ($columns[$key]['type']) {
                    'text' => is_string($value) && mb_strlen($value) <= 2000,
                    'number' => (is_int($value) || is_float($value)) && is_finite($value),
                    'boolean' => is_bool($value),
                    'date' => is_string($value) && preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D', $value, $parts)
                        && checkdate((int) $parts[2], (int) $parts[3], (int) $parts[1]),
                    'select' => is_string($value) && in_array($value, $columns[$key]['options'], true),
                    default => false,
                };
                if (! $valid) {
                    throw $invalid();
                }
            }
        }
        $json = json_encode($rows, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        if (strlen($json) > 65000) {
            throw $invalid();
        }

        return $json;
    }

    /** @param list<array<string,mixed>> $fields */
    public static function checkChange(Property $property, array $fields): void
    {
        self::checkFields($fields);
        $next = array_column($fields, null, 'key');
        foreach ($property->configuration['fields'] as $old) {
            $field = $next[$old['key']] ?? null;
            if (! $field || $old['type'] !== $field['type'] || array_diff($old['options'] ?? [], $field['options'] ?? [])) {
                if ($property->values()->whereNotNull('value_text')->exists()) {
                    throw ValidationException::withMessages(['fields' => __('collections.repeater_in_use')]);
                }
                break;
            }
        }
    }
}
