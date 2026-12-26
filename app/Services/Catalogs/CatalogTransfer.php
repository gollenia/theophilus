<?php

namespace App\Services\Catalogs;

use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;

final class CatalogTransfer
{
    /**
     * @param  array<int, array<string, mixed>>  $fields
     * @return array<string, mixed>
     */
    public static function read(UploadedFile $file, array $fields): array
    {
        if (strtolower($file->getClientOriginalExtension()) === 'json') {
            try {
                $contents = $file->get();
                if ($contents === false) {
                    self::invalid(1);
                }
                $data = json_decode($contents, true, 32, JSON_THROW_ON_ERROR);
            } catch (\JsonException) {
                self::invalid(1);
            }
            if (! is_array($data)) {
                self::invalid(1);
            }

            return array_is_list($data) ? ['entries' => $data] : $data;
        }
        $stream = fopen($file->path(), 'r');
        if ($stream === false) {
            self::invalid(1);
        }
        $header = fgetcsv($stream, escape: '') ?: [];
        $header[0] = preg_replace('/^\xEF\xBB\xBF/', '', $header[0] ?? '');
        $schema = array_column($fields, 'type', 'key');
        if (! in_array('id', $header, true) || count($header) !== count(array_unique($header))) {
            self::invalid(1);
        }
        $entries = [];
        while (($cells = fgetcsv($stream, escape: '')) !== false) {
            if ($cells === [null]) {
                continue;
            }
            if (count($cells) !== count($header)) {
                self::invalid(count($entries) + 2);
            }
            $item = ['names' => [], 'values' => []];
            foreach (array_combine($header, $cells) as $key => $v) {
                $v = preg_replace("/^'(?=[=+@\\-\\t\\r'])/", '', $v);
                if ($key === 'id' || $key === 'icon') {
                    $item[$key] = $v ?: ($v === '0' ? '0' : null);
                } elseif (str_starts_with($key, 'name.')) {
                    if ($v !== '') {
                        $item['names'][substr($key, 5)] = $v;
                    }
                } elseif (isset($schema[$key])) {
                    $item['values'][$key] = $v === '' ? null : match ($schema[$key]) {
                        'number' => is_numeric($v) ? (float) $v : $v,
                        'boolean' => match ($v) {
                            '1','true' => true,'0','false' => false,default => $v
                        },
                        default => $v
                    };
                } else {
                    self::invalid(1);
                }
            }
            $entries[] = $item;
        }
        fclose($stream);

        return ['entries' => $entries];
    }

    public static function invalid(int $row): never
    {
        throw ValidationException::withMessages(['entries' => __('catalog.row', ['row' => $row])]);
    }

    /**
     * @param  array<int, array<string, mixed>>  $entries
     * @param  array<int, array<string, mixed>>  $fields
     */
    public static function csv(array $entries, array $fields): void
    {
        $stream = fopen('php://output', 'w');
        abort_if($stream === false, 500);
        $languages = ['de' => true, 'en' => true];
        foreach ($entries as $item) {
            $languages += $item['names'];
        }
        $keys = array_column($fields, 'key');
        fputcsv($stream, ['id', 'icon', ...array_map(fn ($l) => 'name.'.$l, array_keys($languages)), ...$keys], escape: '');
        foreach ($entries as $item) {
            $values = [$item['id'], $item['icon'], ...array_map(fn ($l) => $item['names'][$l] ?? '', array_keys($languages)), ...array_map(fn ($k) => $item['values'][$k] ?? '', $keys)];
            fputcsv($stream, array_map(fn ($v) => is_bool($v) ? (int) $v : (is_string($v) && preg_match("/^[=+@\\-\\t\\r']/", $v) ? "'".$v : $v), $values), escape: '');
        }
        fclose($stream);
    }
}
