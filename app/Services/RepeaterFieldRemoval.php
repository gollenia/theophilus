<?php

namespace App\Services;

use App\Models\Property;
use App\Models\PropertyValue;

final class RepeaterFieldRemoval
{
    /**
     * Called inside the schema transaction, after checking dependent formulas.
     * The caller must roll back if confirmation is required.
     *
     * @param  list<array<string,mixed>>  $oldFields
     * @return array{labels:list<string>,count:int,version:string}|null
     */
    public static function apply(Property $property, array $oldFields, ?string $confirmation): ?array
    {
        $removed = array_diff_key(
            array_column($oldFields, 'label', 'key'),
            array_column($property->configuration['fields'], 'label', 'key'),
        );
        if (! $removed) {
            return null;
        }

        $keys = $removed;
        foreach ($removed as $key => $label) {
            $keys['_unit_'.$key] = $label;
        }
        $count = 0;
        $versions = [];
        $property->values()->whereNotNull('value_text')->lockForUpdate()->chunkById(100,
            function ($cells) use ($keys, &$count, &$versions, $confirmation) {
                $updates = [];
                foreach ($cells as $cell) {
                    $rows = json_decode($cell->value_text, true, flags: JSON_THROW_ON_ERROR);
                    $remaining = [];
                    foreach ($rows as $row) {
                        $rest = array_diff_key($row, $keys);
                        if (self::filled(array_intersect_key($row, $keys))) {
                            $count++;
                        }
                        if (self::filled($rest)) {
                            $remaining[] = $rest;
                        }
                    }
                    if ($remaining === $rows) {
                        continue;
                    }
                    $versions[$cell->id] = $cell->revision;
                    $updates[] = [
                        'article_id' => $cell->article_id,
                        'property_id' => $cell->property_id,
                        'value_text' => $remaining ? json_encode($remaining, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE) : null,
                        'revision' => $cell->revision + 1,
                    ];
                }
                if ($updates && ($confirmation !== null || ! $count)) {
                    PropertyValue::upsert($updates, ['article_id', 'property_id'], ['value_text', 'revision']);
                }
            });

        if ($count) {
            $version = EditVersion::of([$property->id, $removed, $versions]);
            if ($confirmation !== $version) {
                return ['labels' => array_values($removed), 'count' => $count, 'version' => $version];
            }
        }

        return null;
    }

    /** @param array<string,mixed> $values */
    private static function filled(array $values): bool
    {
        return (bool) array_filter($values, fn ($value) => $value !== null && $value !== '');
    }
}
