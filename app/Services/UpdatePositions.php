<?php

namespace App\Services;

use Illuminate\Database\Query\Builder;

class UpdatePositions
{
    /** @param array<int, int> $positions */
    public static function apply(Builder $query, array $positions, string $column = 'position', bool $timestamps = true): void
    {
        foreach (array_chunk($positions, 500, true) as $batch) {
            $bindings = [];
            foreach ($batch as $id => $position) {
                $bindings[] = $id;
                $bindings[] = $position;
            }
            $values = [$column => $query->newQuery()->selectRaw(
                'CASE id'.str_repeat(' WHEN ? THEN ?', count($batch)).' ELSE id END', $bindings,
            )];
            if ($timestamps) {
                $values['updated_at'] = now();
            }
            (clone $query)->whereIntegerInRaw('id', array_keys($batch))->update($values);
        }
    }
}
