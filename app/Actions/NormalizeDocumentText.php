<?php

namespace App\Actions;

class NormalizeDocumentText
{
    /**
     * @param  array<mixed>  $nodes
     * @return array<mixed>
     */
    public function handle(array $nodes): array
    {
        foreach ($nodes as &$node) {
            if (! is_array($node)) {
                continue;
            }
            if (array_key_exists('text', $node) && $node['text'] === null) {
                $node['text'] = '';
            }
            if (isset($node['children']) && is_array($node['children'])) {
                $node['children'] = $this->handle($node['children']);
            }
        }

        return $nodes;
    }
}
