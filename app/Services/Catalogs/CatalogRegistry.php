<?php

namespace App\Services\Catalogs;

use App\Models\Article;
use App\Models\Property;
use App\Models\Workspace;
use Illuminate\Support\Collection;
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

    /** @var array<int, array<string, string|null>> */
    private array $revisions = [];

    /** @param iterable<CatalogProvider> $providers */
    public function __construct(iterable $providers)
    {
        foreach ($providers as $provider) {
            $this->providers[$provider->code()] = $provider;
        }
    }

    public function reset(): void
    {
        $this->definitions = $this->entries = $this->revisions = [];
    }

    // Only names and navigation targets, without loading schemas or provider entries.
    /**
     * @param  Collection<int,Workspace>  $memberships
     * @return list<array<string, mixed>>
     */
    public function navigation(Collection $memberships): array
    {
        if ($memberships->isEmpty()) {
            return [];
        }
        $catalogs = DB::table('catalogs')->whereIn('workspace_id', $memberships->pluck('id'))
            ->whereNotNull('name')->orderBy('name')
            ->get(['workspace_id', 'code', 'name', 'icon_type', 'icon', 'icon_color'])->groupBy('workspace_id');

        $links = [];
        foreach ($memberships as $workspace) {
            $target = ['workspace_id' => $workspace->id, 'slug' => $workspace->slug, 'workspace' => $workspace->name];
            foreach ($this->providers as $provider) {
                $links[] = $target + ['code' => $provider->code(), 'name' => $provider->name()];
            }
            foreach ($catalogs->get($workspace->id, []) as $row) {
                $links[] = $target + ['code' => $row->code, 'name' => $row->name, 'custom' => true, 'icon' => $row->icon, 'icon_type' => $row->icon_type, 'icon_color' => $row->icon_color];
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
            $this->revisions[$workspace][$code] = $row->revision;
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

    /**
     * Only send labels and formula inputs for references on this page.
     * The searchable index is fetched separately when a picker opens.
     *
     * @param  iterable<Property>  $properties
     * @param  iterable<Article>  $articles
     * @return array<string, array<string, mixed>>
     */
    public function forEntries(Workspace $workspace, iterable $properties, iterable $articles): array
    {
        $result = $this->all($workspace->id);
        $codes = $this->referencedCodes($properties);
        if (! $codes) {
            return $result;
        }
        $direct = $nested = $selected = [];
        foreach ($properties as $property) {
            $config = $property->configuration ?? [];
            if (isset($config['catalog_id'])) {
                $direct[$property->id] = $config['catalog_id'];
            }
            foreach ($config['fields'] ?? [] as $field) {
                if (isset($field['catalog_id'])) {
                    $nested[$property->id][$field['key']] = $field['catalog_id'];
                }
            }
        }
        foreach ($articles as $article) {
            foreach ($article->propertyValues as $value) {
                $id = $value->property_id;
                if (isset($direct[$id])) {
                    foreach (self::selection($value->value_text) as $key) {
                        $selected[$direct[$id]][$key] = true;
                    }
                } elseif (isset($nested[$id])) {
                    foreach (json_decode($value->value_text ?? '[]', true) ?: [] as $row) {
                        foreach ($nested[$id] as $field => $code) {
                            if (isset($row[$field])) {
                                $selected[$code][$row[$field]] = true;
                            }
                        }
                    }
                }
            }
        }

        $this->loadCodes($workspace->id, array_keys($selected));
        foreach ($codes as $code) {
            if (! isset($result[$code])) {
                continue;
            }
            $items = isset($selected[$code]) ? $this->items($workspace->id, $code) : [];
            $result[$code]['lookup'] = route('catalogs.lookup', [$workspace, $code], false);
            $result[$code]['revision'] = $this->revision($workspace->id, $code);
            $keys = $selected[$code] ?? [];
            // Detail fields can reference a second item (e.g. the parent ingredient).
            foreach ($result[$code]['fields'] as $field) {
                if (($field['reference'] ?? null) === 'self') {
                    foreach ($selected[$code] ?? [] as $key => $_) {
                        $parent = $items[$key]['values'][$field['key']] ?? null;
                        if (is_string($parent)) {
                            $keys[$parent] = true;
                        }
                    }
                }
            }
            $result[$code]['items'] = array_map(fn ($item) => array_diff_key($item, ['names' => 1, 'local' => 1, 'search' => 1, 'otherNames' => 1]), array_intersect_key($items, $keys));
        }

        return $result;
    }

    public function revision(int $workspace, string $code): string
    {
        $this->definition($workspace, $code);

        return hash('xxh128', json_encode([
            1, $workspace, $code, app()->getLocale(),
            isset($this->providers[$code]) ? $this->providers[$code]->revision() : null,
            $this->revisions[$workspace][$code] ?? null,
        ], JSON_THROW_ON_ERROR));
    }

    /** @return array<array-key, array<string, mixed>> */
    public function lookup(int $workspace, string $code): array
    {
        return array_map(fn ($item) => array_diff_key($item, ['names' => 1, 'local' => 1]), $this->items($workspace, $code));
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
