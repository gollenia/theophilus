<?php

namespace App\Services;

use App\Models\Property;
use App\Services\Catalogs\CatalogRegistry;
use Illuminate\Validation\ValidationException;

final class Repeater
{
    /** @return array<string, list<string>> */
    public static function rules(bool $repeater, bool $creating): array
    {
        if (! $repeater) {
            return ['fields' => ['missing'], 'preview' => ['missing']];
        }

        return [
            'fields' => [$creating ? 'required' : 'sometimes', 'array', 'list', 'min:1', 'max:24'],
            'preview' => ['sometimes', 'array:mode,field,unit,show_count'],
            'preview.mode' => ['required_with:preview', 'in:compact,first,last,sum,avg,min,max,count'],
            'preview.field' => ['nullable', 'string', 'max:48'],
            'preview.unit' => ['nullable', 'string', 'max:50'],
            'preview.show_count' => ['sometimes', 'boolean'],
            'fields.*' => ['array:key,label,type,options,expression,unit,variable_unit,decimal_places,catalog_id'],
            'fields.*.key' => ['required', 'string', 'distinct', 'regex:/^[a-z][a-z0-9_]{0,47}$/D', 'not_in:true,false,null,and,or,not,in,matches,contains,constructor,prototype'],
            'fields.*.label' => ['required', 'string', 'max:100', 'distinct:ignore_case'],
            'fields.*.type' => ['required', 'in:text,number,boolean,date,select,formula,catalog'],
            'fields.*.catalog_id' => ['required_if:fields.*.type,catalog', 'exclude_unless:fields.*.type,catalog', 'string', 'max:100'],
            'fields.*.expression' => ['required_if:fields.*.type,formula', 'exclude_unless:fields.*.type,formula', 'string', 'max:1024'],
            'fields.*.variable_unit' => ['exclude_unless:fields.*.type,number', 'boolean'],
            'fields.*.unit' => ['exclude_unless:fields.*.type,formula,number', 'nullable', 'string', 'max:50'],
            'fields.*.decimal_places' => ['exclude_unless:fields.*.type,formula', 'integer', 'between:0,6'],
            'fields.*.options' => ['required_if:fields.*.type,select', 'exclude_unless:fields.*.type,select', 'array', 'list', 'min:1', 'max:100'],
            'fields.*.options.*' => ['required', 'string', 'max:100'],
        ];
    }

    /**
     * @param  array<string,mixed>  $data
     * @return array<string,mixed>
     */
    public static function configuration(array $data, ?Property $property = null, ?int $workspace = null): array
    {
        $config = $property->configuration ?? [];
        $fields = $data['fields'] ?? $config['fields'];
        $preview = $data['preview'] ?? $config['preview'] ?? ['mode' => 'compact'];
        $columns = array_column($fields, null, 'key');
        $mode = $preview['mode'] ?? null;
        if (! in_array($mode, ['compact', 'count'], true)) {
            $field = $columns[$preview['field'] ?? ''] ?? null;
            if (! $field || ! $mode || (! in_array($mode, ['first', 'last'], true) && ! in_array($field['type'], ['number', 'formula'], true))) {
                throw ValidationException::withMessages(['preview' => __('collections.repeater_preview')]);
            }
        }
        $numbers = array_values(array_filter($fields, fn ($field) => $field['type'] === 'number'));
        if ($workspace) {
            $numbers = array_merge($numbers, app(CatalogRegistry::class)->numbers($workspace, $fields));
        }
        foreach ($fields as $i => $field) {
            if ($field['type'] === 'number' && isset($field['variable_unit'])) {
                $fields[$i]['variable_unit'] = (bool) $field['variable_unit'];
                if ($fields[$i]['variable_unit']) {
                    unset($fields[$i]['unit']);
                }
            }
            $options = $field['options'] ?? [];
            if (count($options) !== count(array_unique($options))) {
                throw ValidationException::withMessages(['fields' => __('collections.repeater_fields')]);
            }
            if ($field['type'] === 'formula') {
                try {
                    $expression = new RepeaterExpression($field['expression'], $numbers);
                    $fields[$i]['instructions'] = $expression->instructions();
                } catch (InvalidFormula) {
                    throw ValidationException::withMessages(['fields' => __('collections.repeater_expression', ['field' => $field['label']])]);
                }
            }
        }
        if ($property) {
            self::checkChange($property, $fields);
        }

        return [...$config, 'fields' => $fields, 'preview' => $preview];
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
                // Field keys must start with a letter, so per-row unit keys cannot collide.
                if (is_string($key) && str_starts_with($key, '_unit_')) {
                    $number = substr($key, 6);
                    if (empty($columns[$number]['variable_unit']) || $columns[$number]['type'] !== 'number'
                        || ! isset($row[$number]) || ! is_string($value) || trim($value) === '' || mb_strlen($value) > 50) {
                        throw $invalid();
                    }

                    continue;
                }
                if (! isset($columns[$key]) || $columns[$key]['type'] === 'formula') {
                    throw $invalid();
                }
                if ($value === null) {
                    continue;
                }
                $valid = match ($columns[$key]['type']) {
                    'catalog' => is_string($value) && strlen($value) <= 120,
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
    private static function checkChange(Property $property, array $fields): void
    {
        $next = array_column($fields, null, 'key');
        $removedUnits = [];
        foreach ($property->configuration['fields'] as $old) {
            if ($old['type'] === 'formula') {
                continue;
            }
            $field = $next[$old['key']] ?? null;
            if (! $field) {
                continue;
            }
            if (! empty($old['variable_unit']) && empty($field['variable_unit'])) {
                $removedUnits[] = '_unit_'.$old['key'];
            }
            if (($old['catalog_id'] ?? null) !== ($field['catalog_id'] ?? null) || $old['type'] !== $field['type'] || array_diff($old['options'] ?? [], $field['options'] ?? [])) {
                if ($property->values()->whereNotNull('value_text')->exists()) {
                    throw ValidationException::withMessages(['fields' => __('collections.repeater_in_use')]);
                }

                return;
            }
        }
        if ($removedUnits && $property->values()->where(function ($query) use ($removedUnits) {
            foreach ($removedUnits as $key) {
                $query->orWhereRaw("value_text LIKE ? ESCAPE '!'", ['%"'.str_replace('_', '!_', $key).'":%']);
            }
        })->exists()) {
            throw ValidationException::withMessages(['fields' => __('collections.repeater_units_in_use')]);
        }
    }
}
