<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class AudioBlockReferences
{
    /** @param array<mixed> $nodes */
    public function contains(array $nodes, string $blockId, int $fileId): bool
    {
        foreach ($nodes as $node) {
            if (! is_array($node)) {
                continue;
            }
            if (($node['type'] ?? null) === 'audio' && ($node['id'] ?? null) === $blockId && (int) ($node['file_id'] ?? 0) === $fileId) {
                return true;
            }
            if (is_array($node['children'] ?? null) && $this->contains($node['children'], $blockId, $fileId)) {
                return true;
            }
        }

        return false;
    }

    /** @param array<mixed> $nodes */
    public function removeUnlinked(int $articleId, array $nodes): void
    {
        $ids = DB::table('audio_transcriptions')->where('article_id', $articleId)->get(['id', 'block_id', 'workspace_file_id'])
            ->filter(fn ($row): bool => ! $this->contains($nodes, $row->block_id, (int) $row->workspace_file_id))->pluck('id');
        if ($ids->isNotEmpty()) {
            DB::table('audio_transcriptions')->whereIn('id', $ids)->delete();
        }
    }
}
