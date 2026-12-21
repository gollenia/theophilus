<?php

namespace App\Services;

use App\Models\TaskAttachment;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class TaskFiles
{
    /** @param array<int, string> $paths */
    public function cleanupAfterCommit(array $paths): void
    {
        if ($paths) {
            DB::afterCommit(fn () => $this->deleteUnreferencedFiles($paths));
        }
    }

    /** @param array<int, string> $paths */
    private function deleteUnreferencedFiles(array $paths): void
    {
        foreach (array_chunk(array_unique($paths), 500) as $batch) {
            $referenced = TaskAttachment::query()->whereIn('path', $batch)->pluck('path')->all();
            $unused = array_diff($batch, $referenced);
            if ($unused) {
                Storage::disk('local')->delete(array_values($unused));
            }
        }
    }
}
