<?php

namespace App\Services;

final class EditVersion
{
    // Compare the editable part only, independent of JSON object key order.
    /** @param array<array-key, mixed> $data */
    public static function of(array $data): string
    {
        return hash('sha256', json_encode(self::ordered($data), JSON_THROW_ON_ERROR));
    }

    /**
     * @param  array<array-key, mixed>  $data
     * @return array<array-key, mixed>
     */
    private static function ordered(array $data): array
    {
        if (! array_is_list($data)) {
            ksort($data);
        }
        foreach ($data as $key => $value) {
            if (is_array($value)) {
                $data[$key] = self::ordered($value);
            }
        }

        return $data;
    }
}
