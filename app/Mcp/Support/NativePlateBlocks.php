<?php

namespace App\Mcp\Support;

use App\Models\MediaAsset;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use App\Services\WorkspaceFileUsage;
use Illuminate\Support\Str;
use InvalidArgumentException;
use JsonException;

class NativePlateBlocks
{
    public function __construct(private InteractiveSpecValidator $interactive, private WorkspaceFileUsage $files) {}

    /** @param array<mixed> $blocks
     * @return list<array<string, mixed>>
     */
    public function normalize(array $blocks): array
    {
        if (! array_is_list($blocks) || count($blocks) > 1000) {
            throw new InvalidArgumentException('Blocks must be a list of at most 1000 Plate elements.');
        }
        try {
            $encoded = json_encode($blocks, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new InvalidArgumentException('Blocks must contain valid JSON.');
        }
        if (strlen($encoded) > 1000000) {
            throw new InvalidArgumentException('Blocks are too large.');
        }
        $count = 0;
        $this->checkStructure($blocks, 0, $count);
        $ids = [];
        foreach ($blocks as &$block) {
            $this->element($block, $ids, true);
        }

        return $blocks;
    }

    /** @param array<mixed> $content
     * @param  array<mixed>  $previous
     */
    public function validateReferences(array $content, array $previous, Workspace $workspace, User $user): void
    {
        $assets = $this->assetIds($content);
        $files = $this->files->ids($content);
        if (MediaAsset::query()->where('workspace_id', $workspace->id)->whereIn('id', $assets)->count() !== count($assets)
            || WorkspaceFile::query()->where('workspace_id', $workspace->id)->whereIn('id', $files)->count() !== count($files)) {
            throw new InvalidArgumentException('A referenced media asset or file is unavailable in this workspace.');
        }
        if (! $user->workspaces()->whereKey($workspace->id)->exists()) {
            $newAssets = array_diff($assets, $this->assetIds($previous));
            if (($newAssets !== [] && MediaAsset::query()->whereIn('id', $newAssets)->where('uploaded_by', $user->id)->count() !== count($newAssets))
                || array_diff($files, $this->files->ids($previous)) !== []) {
                throw new InvalidArgumentException('You cannot add those workspace media assets or files.');
            }
        }
    }

    /** @param array<mixed> $existing
     * @param  array<mixed>  $added
     */
    public function assertNoIdCollisions(array $existing, array $added): void
    {
        $ids = [];
        $collect = function (array $nodes) use (&$collect, &$ids): void {
            foreach ($nodes as $node) {
                if (! is_array($node)) {
                    continue;
                }
                if (is_string($node['id'] ?? null)) {
                    $ids[$node['id']] = true;
                }
                if (is_array($node['children'] ?? null)) {
                    $collect($node['children']);
                }
            }
        };
        $collect($existing);
        $check = function (array $nodes) use (&$check, $ids): void {
            foreach ($nodes as $node) {
                if (isset($node['id']) && isset($ids[$node['id']])) {
                    throw new InvalidArgumentException('An appended block ID already exists in the document.');
                }
                if (isset($node['children'])) {
                    $check($node['children']);
                }
            }
        };
        $check($added);
    }

    /** @param array<mixed> $nodes
     * @return list<int>
     */
    private function assetIds(array $nodes): array
    {
        $ids = [];
        foreach ($nodes as $node) {
            if (! is_array($node)) {
                continue;
            }
            if (($node['type'] ?? null) === 'img' && is_numeric($node['asset_id'] ?? null)) {
                $ids[] = (int) $node['asset_id'];
            }
            if (is_array($node['children'] ?? null)) {
                array_push($ids, ...$this->assetIds($node['children']));
            }
        }

        return array_values(array_unique($ids));
    }

    private function checkStructure(mixed $value, int $depth, int &$count): void
    {
        if (++$count > 30000 || $depth > 40) {
            throw new InvalidArgumentException('Blocks are too complex.');
        }
        if (is_array($value)) {
            foreach ($value as $key => $child) {
                if (in_array($key, ['__proto__', 'constructor', 'prototype'], true)) {
                    throw new InvalidArgumentException('Blocks contain a reserved property name.');
                }
                $this->checkStructure($child, $depth + 1, $count);
            }
        }
    }

    /** @param array<string, bool> $ids */
    private function element(mixed &$node, array &$ids, bool $root = false): void
    {
        if (! is_array($node) || array_is_list($node)) {
            throw new InvalidArgumentException('Each Plate node must be an object.');
        }
        if (! $root && array_key_exists('text', $node)) {
            if (! is_string($node['text']) || isset($node['children']) || isset($node['type'])) {
                throw new InvalidArgumentException('A text leaf must contain text and no type or children.');
            }

            return;
        }
        if (! is_string($node['type'] ?? null) || $node['type'] === '' || strlen($node['type']) > 100
            || ! is_array($node['children'] ?? null) || ! array_is_list($node['children']) || $node['children'] === []) {
            throw new InvalidArgumentException('Each Plate element needs a type and a non-empty children array.');
        }
        if ($root && ! isset($node['id'])) {
            $node['id'] = (string) Str::uuid();
        }
        if (isset($node['id'])) {
            if (! is_string($node['id']) || $node['id'] === '' || strlen($node['id']) > 255 || isset($ids[$node['id']])) {
                throw new InvalidArgumentException('Block IDs must be unique non-empty strings.');
            }
            $ids[$node['id']] = true;
        }
        if ($node['type'] === 'a') {
            $url = $node['url'] ?? null;
            $scheme = is_string($url) ? parse_url($url, PHP_URL_SCHEME) : false;
            if (! is_string($url) || preg_match('/[\x00-\x20\x7f]/', $url) || $scheme === false || ($scheme !== null && ! in_array(strtolower($scheme), ['http', 'https', 'mailto'], true))) {
                throw new InvalidArgumentException('The block contains an unsafe link.');
            }
        }
        if ($node['type'] === 'interactive') {
            if (! is_array($node['spec'] ?? null) || (isset($node['schemaVersion']) && $node['schemaVersion'] !== 1)) {
                throw new InvalidArgumentException('An interactive block needs a valid version 1 spec.');
            }
            $spec = $node['spec'];
            if (isset($spec['state']) && $spec['state'] === []) {
                $spec['state'] = (object) [];
            }
            if (isset($spec['elements']) && is_array($spec['elements'])) {
                foreach ($spec['elements'] as &$element) {
                    if (isset($element['props']) && $element['props'] === []) {
                        $element['props'] = (object) [];
                    }
                }
                unset($element);
                $spec['elements'] = (object) $spec['elements'];
            }
            $validated = $this->interactive->block(json_encode($spec, JSON_THROW_ON_ERROR));
            $node['spec'] = $validated['spec'];
            $node['schemaVersion'] = 1;
        }
        foreach ($node['children'] as &$child) {
            $this->element($child, $ids);
        }
    }
}
