<?php

namespace App\Services\Catalogs;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class CatalogRegistry
{
    private array $providers = [];

    private array $definitions = [];

    private array $entries = [];

    public function __construct(iterable $providers)
    {
        foreach ($providers as $provider) {
            $this->providers[$provider->code()] = $provider;
        }
    }

    public function reset(): void
    {
        $this->definitions = $this->entries = [];
    }

    public function all(int $workspace): array
    {
        if (isset($this->definitions[$workspace])) {
            return $this->definitions[$workspace];
        }
        $list = [];
        foreach ($this->providers as $code => $provider) {
            $list[$code] = ['code' => $code, 'name' => $provider->name(), 'provided' => true, 'fields' => array_map(fn ($f) => $f + ['locked' => true], $provider->fields())];
        }
        foreach (DB::table('catalogs')->where('workspace_id', $workspace)->get() as $row) {
            $code = $row->code;
            if (! $row->name && ! isset($list[$code])) {
                continue;
            }
            $list[$code] ??= ['code' => $code, 'name' => $row->name, 'provided' => false, 'fields' => []];
            $list[$code]['fields'] = array_merge($list[$code]['fields'], json_decode($row->fields, true, flags: JSON_THROW_ON_ERROR));
            $list[$code]['id'] = $row->id;
        }

        return $this->definitions[$workspace] = $list;
    }

    public function definition(int $workspace, string $code): array
    {
        return $this->all($workspace)[$code] ?? throw ValidationException::withMessages(['catalog_id' => __('catalog.invalid')]);
    }

    /** @return list<string> */
    private function referencedCodes(iterable $properties): array
    {
        $codes = [];
        foreach ($properties as $property) {
            $config = $property->configuration ?? [];
            foreach ([$config, ...($config['fields'] ?? [])] as $field) {
                if (isset($field['catalog_id'])) {
                    $codes[$field['catalog_id']] = true;
                }
            }
        }

        return array_keys($codes);
    }

    public function preload(int $workspace, iterable $properties): void
    {
        $this->loadCodes($workspace, $this->referencedCodes($properties));
    }

    private function loadCodes(int $workspace, array $codes): void
    {
        $pending = [];
        foreach ($codes as $code) {
            if (! isset($this->entries[$workspace][$code])) {
                $catalog = $this->all($workspace)[$code] ?? null;
                if ($catalog) {
                    $pending[$code] = $catalog;
                }
            }
        }
        $ids = array_column($pending, 'id');
        $rows = $ids ? DB::table('catalog_entries')->whereIn('catalog_id', $ids)->get()->groupBy('catalog_id') : [];
        foreach ($pending as $code => $catalog) {
            $this->entries[$workspace][$code] = $this->resolveItems($catalog, $rows[$catalog['id'] ?? null] ?? []);
        }
    }

    public function items(int $workspace, string $code): array
    {
        if (! isset($this->entries[$workspace][$code])) {
            $this->loadCodes($workspace, [$code]);
        }

        return $this->entries[$workspace][$code] ?? throw ValidationException::withMessages(['catalog_id' => __('catalog.invalid')]);
    }

    private function resolveItems(array $catalog, iterable $rows): array
    {
        $code = $catalog['code'];
        $items = isset($this->providers[$code]) ? $this->providers[$code]->entries() : [];
        foreach ($rows as $row) {
            $base = $items[$row->code] ?? [];
            $items[$row->code] = [
                'names' => $base['names'] ?? [], 'local' => json_decode($row->names, true),
                'values' => ($base['values'] ?? []) + json_decode($row->attributes, true),
                'image' => $base['image'] ?? null, 'icon' => $row->icon,
                'deleted' => $row->deleted_at !== null || ($base['deleted'] ?? false) || ($catalog['provided'] && ! $base),
            ];
        }
        $locale = app()->getLocale();
        foreach ($items as $key => &$item) {
            $names = ($item['local'] ?? []) + $item['names'];
            $item['name'] = $names[$locale] ?? $names['en'] ?? (reset($names) ?: (string) $key);
            $item['code'] = (string) $key;
        }

        return $items;
    }

    public function check(int $workspace, string $code, mixed $id, ?string $previous = null): void
    {
        if ($id === null) {
            return;
        }
        $item = is_string($id) ? ($this->items($workspace, $code)[$id] ?? null) : null;
        if (! $item || ($item['deleted'] && $id !== $previous)) {
            throw ValidationException::withMessages(['value' => __('catalog.invalid')]);
        }
    }

    // Only attach referenced catalogs once per page. Formula previews and selectors share the same index.
    public function page(int $workspace, iterable $properties): array
    {
        $result = $this->all($workspace);
        $codes = $this->referencedCodes($properties);
        $this->loadCodes($workspace, $codes);
        foreach ($codes as $code) {
            if (! isset($result[$code])) {
                continue;
            }
            $result[$code]['items'] = array_map(fn ($item) => array_diff_key($item, ['names' => 1, 'local' => 1]) + ['search' => implode(' ', array_unique([...array_values($item['names']), ...array_values($item['local'] ?? [])]))], $this->items($workspace, $code));
        }

        return $result;
    }

    public function numbers(int $workspace, array $fields): array
    {
        $numbers = [];
        foreach ($fields as $field) {
            if ($field['type'] !== 'catalog') {
                continue;
            }
            foreach ($this->definition($workspace, $field['catalog_id'])['fields'] as $extra) {
                if ($extra['type'] === 'number') {
                    $numbers[] = ['key' => '_cat_'.strlen($field['key']).'_'.$field['key'].'_'.$extra['key'], 'type' => 'number', 'source' => $field['key'], 'column' => $extra['key'], 'catalog_id' => $field['catalog_id']];
                }
            }
        }

        return $numbers;
    }

    public function rows(int $workspace, array $fields, array $rows): array
    {
        foreach ($this->numbers($workspace, $fields) as $number) {
            $items = $this->items($workspace, $number['catalog_id']);
            foreach ($rows as &$row) {
                $row[$number['key']] = $items[$row[$number['source']] ?? '']['values'][$number['column']] ?? null;
            }
            unset($row);
        }

        return $rows;
    }
}
