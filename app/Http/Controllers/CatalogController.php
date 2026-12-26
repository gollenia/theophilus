<?php

namespace App\Http\Controllers;

use App\Models\Workspace;
use App\Services\Catalogs\CatalogRegistry;
use App\Services\Catalogs\CatalogTransfer;
use App\Services\EditVersion;
use App\Services\Repeater;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CatalogController extends Controller
{
    public function __construct(private CatalogRegistry $registry) {}

    private function authorizeCatalog(Request $request, Workspace $workspace, bool $edit = false): void
    {
        $membership = $request->user()->workspaces()->whereKey($workspace->id);
        if ($edit) {
            $membership->wherePivotIn('role', ['owner', 'editor']);
        }
        abort_unless($membership->exists(), 403);
    }

    public function index(Request $request, Workspace $workspace): Response
    {
        $memberships = $request->user()->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color']);
        abort_unless($memberships->contains('id', $workspace->id), 403);
        $summaries = $memberships->map(fn (Workspace $item): array => [
            'id' => $item->id, 'name' => $item->name, 'description' => $item->description, 'slug' => $item->slug,
            'icon' => $item->icon, 'icon_type' => $item->icon_type, 'color' => $item->color, 'role' => $item->getRelationValue('pivot')->role,
        ]);

        $list = $this->registry->all($workspace->id);
        $code = $request->string('catalog')->toString();
        if (! isset($list[$code])) {
            $code = array_key_first($list) ?? abort(404);
        }

        $items = $this->registry->items($workspace->id, $code);
        $list[$code]['version'] = $this->schemaVersion($list[$code]);
        $list[$code]['importVersion'] = $this->importVersion($list[$code], $items);
        foreach ($items as &$item) {
            $item['version'] = $this->entryVersion($item);
        }
        unset($item);

        return Inertia::render('catalogs/index', [
            'workspace' => $summaries->firstWhere('id', $workspace->id),
            'workspaces' => $summaries, 'articles' => $workspace->navigationTree(),
            'catalogs' => $list, 'active' => $code, 'items' => array_values($items),
        ]);
    }

    /** @param array<string, mixed> $item */
    private function entryVersion(array $item): ?string
    {
        return isset($item['local']) ? EditVersion::of([$item['local'], $item['values'], $item['icon'], $item['deleted'], $item['disabled'] ?? false]) : null;
    }

    /** @param array<string, mixed> $catalog */
    private function schemaVersion(array $catalog): string
    {
        return EditVersion::of([$catalog['provided'] ? null : $catalog['name'], array_values(array_filter($catalog['fields'], fn ($field) => empty($field['locked'])))]);
    }

    /**
     * @param  array<string, mixed>  $catalog
     * @param  array<array-key, array<string, mixed>>  $items
     */
    private function importVersion(array $catalog, array $items): string
    {
        return EditVersion::of([$this->schemaVersion($catalog), array_map($this->entryVersion(...), $items)]);
    }

    private function checkVersion(mixed $expected, ?string $current): void
    {
        if ($expected !== $current) {
            throw ValidationException::withMessages(['version' => __('catalog.conflict')]);
        }
    }

    public function save(Request $request, Workspace $workspace): RedirectResponse
    {
        $this->authorizeCatalog($request, $workspace, true);
        $data = $request->validate(['version' => ['nullable', 'string', 'size:64'], 'code' => ['nullable', 'string', 'max:100'], 'name' => ['nullable', 'string', 'max:120'], 'fields' => ['sometimes', 'array'], 'entries' => ['sometimes', 'array'], 'file' => ['nullable', 'file', 'max:4096', 'extensions:csv,json'], 'toggle' => ['sometimes', 'required', 'string', 'max:120', 'prohibits:fields,name,file,entries,remove'], 'remove' => ['nullable', 'string', 'max:120']]);
        $code = $data['code'] ?? 'custom-'.Str::uuid();
        DB::transaction(function () use ($data, $workspace, $code) {
            Workspace::whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            $this->registry->reset();
            $current = isset($data['code']) ? $this->registry->definition($workspace->id, $code) : null;
            $provided = $current['provided'] ?? false;
            $items = $current ? $this->registry->items($workspace->id, $code) : [];
            if ($current && isset($data['file'])) {
                $this->checkVersion($data['version'] ?? null, $this->importVersion($current, $items));
            } elseif ($current && (isset($data['fields']) || isset($data['name']))) {
                $this->checkVersion($data['version'] ?? null, $this->schemaVersion($current));
            }
            $old = array_values(array_filter($current['fields'] ?? [], fn ($f) => empty($f['locked'])));
            if (isset($data['file'])) {
                $data = array_replace($data, array_intersect_key(CatalogTransfer::read($data['file'], $old), array_flip(['fields', 'entries'])));
                if (! isset($data['entries'])) {
                    CatalogTransfer::invalid(1);
                }
            }
            $name = $provided ? null : ($data['name'] ?? $current['name'] ?? null);
            if (! $provided && ! $name) {
                throw ValidationException::withMessages(['name' => __('catalog.invalid')]);
            }
            $fields = $data['fields'] ?? $old;
            if ($fields !== []) {
                $rules = Repeater::rules(true, true);
                $rules['fields.*'] = ['array:key,type,label,options'];
                $rules['fields.*.type'] = ['required', 'in:text,number,boolean,date,select'];
                $rules['fields.*.key'][] = 'not_in:id,icon';
                $fields = validator(['fields' => $fields], $rules)->validate()['fields'];
            }
            $byKey = array_column($fields, null, 'key');
            foreach ($old as $f) {
                $next = $byKey[$f['key']] ?? null;
                if (! $next || $next['type'] !== $f['type'] || array_diff($f['options'] ?? [], $next['options'] ?? [])) {
                    throw ValidationException::withMessages(['fields' => __('catalog.invalid')]);
                }
            }
            foreach ($current['fields'] ?? [] as $f) {
                if (! empty($f['locked']) && isset($byKey[$f['key']])) {
                    throw ValidationException::withMessages(['fields' => __('catalog.invalid')]);
                }
            }
            $where = ['workspace_id' => $workspace->id, 'code' => $code];
            DB::table('catalogs')->updateOrInsert($where, ['name' => $name, 'fields' => json_encode($fields, JSON_THROW_ON_ERROR)]);
            $id = DB::table('catalogs')->where($where)->value('id');
            if (isset($data['toggle'])) {
                $key = $data['toggle'];
                $item = $items[$key] ?? null;
                if (! $item || $item['deleted']) {
                    throw ValidationException::withMessages(['toggle' => __('catalog.invalid')]);
                }
                $this->checkVersion($data['version'] ?? null, $this->entryVersion($item));
                // A package entry may not yet have a workspace override.
                DB::table('catalog_entries')->upsert([[
                    'catalog_id' => $id, 'code' => $key, 'names' => '[]', 'attributes' => '[]',
                    'disabled' => empty($item['disabled']),
                ]], ['catalog_id', 'code'], ['disabled']);

                return;
            }
            if (isset($data['remove'])) {
                abort_if($provided, 403);
                $this->checkVersion($data['version'] ?? null, $this->entryVersion($items[$data['remove']] ?? []));
                DB::table('catalog_entries')->where(['catalog_id' => $id, 'code' => $data['remove']])->update(['deleted_at' => now()]);
            }
            $entries = $data['entries'] ?? [];
            if (! is_array($entries) || ! array_is_list($entries) || count($entries) > 10000) {
                CatalogTransfer::invalid(1);
            }
            // Keep the original spelling, including retired IDs and legacy case variants.
            $reserved = array_fill_keys(array_map('strtolower', array_keys($items)), true);
            $seen = [];
            $rows = [];
            foreach ($entries as $i => $entry) {
                $line = $i + (isset($data['file']) && strtolower($data['file']->getClientOriginalExtension()) === 'csv' ? 2 : 1);
                if (! is_array($entry) || ! is_array($entry['names'] ?? [])) {
                    CatalogTransfer::invalid($line);
                }
                $key = $entry['id'] ?? null;
                $names = array_filter((array) ($entry['names'] ?? []), fn ($v) => $v !== null && $v !== '');
                $values = $entry['values'] ?? [];
                $icon = $entry['icon'] ?? null;
                if (! is_string($key) || ! preg_match('/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,119}$/D', $key) || in_array($key, ['constructor', 'prototype', 'toString'], true) || isset($seen[strtolower($key)]) || (! isset($items[$key]) && ($provided || isset($reserved[strtolower($key)]))) || ($items[$key]['deleted'] ?? false) || ! is_array($values) || (! $provided && ! $names) || ($icon !== null && (! is_string($icon) || mb_strlen($icon) > (str_starts_with($icon, 'lucide:') ? 100 : 16) || $provided))) {
                    CatalogTransfer::invalid($line);
                }
                if (! isset($data['file'])) {
                    $this->checkVersion($entry['version'] ?? null, $this->entryVersion($items[$key] ?? []));
                }
                $seen[strtolower($key)] = true;
                foreach ($names as $lang => $text) {
                    if (! preg_match('/^[a-z]{2,3}(-[A-Z]{2})?$/D', $lang) || ! is_string($text) || trim($text) === '' || mb_strlen($text) > 200) {
                        CatalogTransfer::invalid($line);
                    }
                }
                $values = array_filter($values, fn ($v) => $v !== null && $v !== '');
                if ($values) {
                    try {
                        Repeater::encode([$values], $fields);
                    } catch (ValidationException) {
                        CatalogTransfer::invalid($line);
                    }
                }
                $rows[] = ['catalog_id' => $id, 'code' => $key, 'names' => json_encode($names, JSON_THROW_ON_ERROR), 'icon' => $icon, 'attributes' => json_encode($values, JSON_THROW_ON_ERROR)];
            }
            foreach (array_chunk($rows, 100) as $chunk) {
                DB::table('catalog_entries')->upsert($chunk, ['catalog_id', 'code'], ['names', 'icon', 'attributes']);
            }
        });
        $this->registry->reset();

        return to_route('catalogs.index', ['workspace' => $workspace->slug, 'catalog' => $code]);
    }

    public function export(Request $request, Workspace $workspace, string $code, string $format): StreamedResponse
    {
        $this->authorizeCatalog($request, $workspace);
        $catalog = $this->registry->definition($workspace->id, $code);
        $fields = array_values(array_filter($catalog['fields'], fn ($f) => empty($f['locked'])));
        $entries = [];
        foreach ($this->registry->items($workspace->id, $code) as $item) {
            if ($item['deleted']) {
                continue;
            }
            if ($catalog['provided'] && empty($item['local']) && ! array_intersect_key($item['values'], array_column($fields, 'type', 'key'))) {
                continue;
            }
            $entries[] = ['id' => $item['code'], 'names' => $item['local'] ?? [], 'icon' => $item['icon'] ?? null, 'values' => array_intersect_key($item['values'], array_column($fields, 'type', 'key'))];
        }

        return response()->streamDownload(function () use ($format, $entries, $fields) {
            if ($format === 'csv') {
                CatalogTransfer::csv($entries, $fields);
            } else {
                echo json_encode(compact('fields', 'entries'), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR);
            }
        }, $code.'.'.$format);
    }
}
