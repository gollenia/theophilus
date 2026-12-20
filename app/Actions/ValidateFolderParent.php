<?php

namespace App\Actions;

use App\Models\FileFolder;
use App\Models\MediaFolder;
use App\Models\Workspace;
use Illuminate\Validation\ValidationException;

class ValidateFolderParent
{
    /** @param class-string<FileFolder|MediaFolder> $model */
    public static function handle(string $model, Workspace $workspace, ?int $parentId, ?int $folderId = null): void
    {
        if ($parentId === null) {
            return;
        }
        $parents = $model::query()->where('workspace_id', $workspace->id)->pluck('parent_id', 'id');
        $seen = [];
        while ($parentId !== null) {
            if ($parentId === $folderId || isset($seen[$parentId])) {
                throw ValidationException::withMessages(['parent_id' => 'Ungültiger Zielordner.']);
            }
            $seen[$parentId] = true;
            abort_unless($parents->has($parentId), 404);
            $parentId = $parents->get($parentId);
        }
    }
}
