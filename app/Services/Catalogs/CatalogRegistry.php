<?php

namespace App\Services\Catalogs;

use App\Models\OAuthUser;
use App\Models\Property;
use App\Models\User;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class CatalogRegistry
{
    /** @var array<string, CatalogProvider> */
    private array $providers = [];

    /** @var array<int, array<string, array<string, mixed>>> */
    private array $definitions = [];

    /** @var array<int, array<string, array<array-key, array<string, mixed>>>> */
    private array $entries = [];

    /** @param iterable<CatalogProvider> $providers */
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

    // Only names and navigation targets, without loading schemas or provider entries.
    /** @return list<array<string, mixed>> */
    public function navigation(User|OAuthUser $user): array
    {
        $rows = $user->workspaces()
            ->leftJoin('catalogs', fn (JoinClause $join) => $join
                ->on('catalogs.workspace_id', '=', 'workspaces.id')->whereNotNull('catalogs.name'))
            ->orderBy('workspaces.name')->orderBy('catalogs.name')
            ->toBase()->get(['workspaces.id', 'workspaces.slug', 'workspaces.name as workspace', 'catalogs.code', 'catalogs.name']);

        $links = [];
        foreach ($rows->groupBy('id') as $id => $group) {
            $target = ['workspace_id' => $id, 'slug' => $group->first()->slug, 'workspace' => $group->first()->workspace];
            foreach ($this->providers as $provider) {
                $links[] = $target + ['code' => $provider->code(), 'name' => $provider->name()];
            }
            foreach ($group as $row) {
                if ($row->code !== null) {
                    $links[] = $target + ['code' => $row->code, 'name' => $row->name];
                }
            }
        }

        return $links;
    }

    /** @return array<string, array<string, mixed>> */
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

    /** @return array<string, mixed> */
    public function definition(int $workspace, string $code): array
    {
        return $this->all($workspace)[$code] ?? throw ValidationException::withMessages(['catalog_id' => __('catalog.invalid')]);
    }

    /**
     * @param  iterable<Property>  $properties
     * @return list<string>
     */
    public function referencedCodes(iterable $properties): array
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

    /** @param iterable<Property> $properties */
    public function preload(int $workspace, iterable $properties): void
    {
        $this->loadCodes($workspace, $this->referencedCodes($properties));
    }

    /** @param list<string> $codes */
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

    /** @return array<array-key, array<string, mixed>> */
    public function items(int $workspace, string $code): array
    {
        if (! isset($this->entries[$workspace][$code])) {
            $this->loadCodes($workspace, [$code]);
        }

        return $this->entries[$workspace][$code] ?? throw ValidationException::withMessages(['catalog_id' => __('catalog.invalid')]);
    }

    /**
     * @param  array<string, mixed>  $catalog
     * @param  iterable<\stdClass>  $rows
     * @return array<array-key, array<string, mixed>>
     */
    private function resolveItems(array $catalog, iterable $rows): array
    {
        $code = $catalog['code'];
        $items = isset($this->providers[$code]) ? $this->providers[$code]->entries() : [];
        foreach ($rows as $row) {
            $base = $items[$row->code] ?? [];
            $items[$row->code] = [
                'synonyms' => $base['synonyms'] ?? [],
                'names' => $base['names'] ?? [], 'local' => json_decode($row->names, true),
                'values' => ($base['values'] ?? []) + json_decode($row->attributes, true),
                'image' => $base['image'] ?? null, 'icon' => $row->icon,
                'disabled' => (bool) $row->disabled,
                'deleted' => $row->deleted_at !== null || ($base['deleted'] ?? false) || ($catalog['provided'] && ! $base),
            ];
        }
        $locale = app()->getLocale();
        foreach ($items as $key => &$item) {
            $names = ($item['local'] ?? []) + $item['names'];
            $item['name'] = $names[$locale] ?? $names['en'] ?? (reset($names) ?: (string) $key);
            $item['code'] = (string) $key;
            $terms = $item['synonyms'] ?? [];
            foreach ([$item['names'], $item['local'] ?? []] as $translations) {
                foreach ($translations as $language => $name) {
                    $terms[$language][] = $name;
                }
            }
            $item['search'] = array_values(array_unique($terms[$locale] ?? []));
            unset($terms[$locale], $item['synonyms']);
            $item['otherNames'] = array_values(array_unique(array_merge(...array_values($terms))));
        }

        return $items;
    }

    /** Single selections keep their original code. Only lists of two or more need JSON.
     * @return list<string>
     */
    public static function selection(?string $stored): array
    {
        if ($stored === null || $stored === '') {
            return [];
        }

        return str_starts_with($stored, '[') ? json_decode($stored, true, flags: JSON_THROW_ON_ERROR) : [$stored];
    }

    public function names(int $workspace, string $code, ?string $stored): ?string
    {
        $ids = self::selection($stored);
        if (! $ids) {
            return null;
        }
        $items = $this->items($workspace, $code);

        return implode(', ', array_map(fn ($id) => $items[$id]['name'] ?? $id, $ids));
    }

    public function check(int $workspace, string $code, mixed $id, ?string $previous = null): void
    {
        if ($id === null) {
            return;
        }
        $item = is_string($id) ? ($this->items($workspace, $code)[$id] ?? null) : null;
        if (! $item || (($item['deleted'] || ! empty($item['disabled'])) && $id !== $previous)) {
            throw ValidationException::withMessages(['value' => __('catalog.invalid')]);
        }
    }

    // Only attach referenced catalogs once per page. Formula previews and selectors share the same index.
    /**
     * @param  iterable<Property>  $properties
     * @return array<string, array<string, mixed>>
     */
    public function page(int $workspace, iterable $properties): array
    {
        $result = $this->all($workspace);
        $codes = $this->referencedCodes($properties);
        $this->loadCodes($workspace, $codes);
        foreach ($codes as $code) {
            if (! isset($result[$code])) {
                continue;
            }
            $result[$code]['items'] = array_map(fn ($item) => array_diff_key($item, ['names' => 1, 'local' => 1]), $this->items($workspace, $code));
        }

        return $result;
    }

    /**
     * @param  array<int, array<string, mixed>>  $fields
     * @return list<array<string, mixed>>
     */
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

    /**
     * @param  array<int, array<string, mixed>>  $fields
     * @param  array<int, array<string, mixed>>  $rows
     * @return array<int, array<string, mixed>>
     */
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
