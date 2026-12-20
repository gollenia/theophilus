<?php

namespace App\Http\Controllers\Media;

use App\Http\Controllers\Controller;
use App\Models\FileFolder;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class FileFolderController extends Controller
{
    public function store(Request $request, Workspace $workspace): RedirectResponse
    {
        $this->authorizeEditor($request, $workspace);
        $data = $request->validate(['name' => ['required', 'string', 'max:255'], 'parent_id' => ['nullable', 'integer']]);
        DB::transaction(function () use ($workspace, $data): void {
            Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            $this->validateParent($workspace, $data['parent_id'] ?? null);
            FileFolder::query()->create(['workspace_id' => $workspace->id, 'name' => trim($data['name']), 'parent_id' => $data['parent_id'] ?? null]);
        });

        return back();
    }

    public function update(Request $request, Workspace $workspace, FileFolder $fileFolder): RedirectResponse
    {
        $this->authorizeEditor($request, $workspace);
        abort_unless($fileFolder->workspace_id === $workspace->id, 404);
        $data = $request->validate(['name' => ['sometimes', 'required', 'string', 'max:255'], 'parent_id' => ['sometimes', 'nullable', 'integer']]);
        DB::transaction(function () use ($workspace, $fileFolder, $data): void {
            Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            if (array_key_exists('parent_id', $data)) {
                $this->validateParent($workspace, $data['parent_id'], $fileFolder->id);
            }
            if (isset($data['name'])) {
                $data['name'] = trim($data['name']);
            }
            $fileFolder->update($data);
        });

        return back();
    }

    public function destroy(Request $request, Workspace $workspace, FileFolder $fileFolder): RedirectResponse
    {
        $this->authorizeEditor($request, $workspace);
        abort_unless($fileFolder->workspace_id === $workspace->id, 404);
        DB::transaction(function () use ($workspace, $fileFolder): void {
            Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            if (FileFolder::query()->where('parent_id', $fileFolder->id)->exists() || WorkspaceFile::query()->where('folder_id', $fileFolder->id)->exists()) {
                throw ValidationException::withMessages(['folder' => 'Nur leere Ordner können gelöscht werden.']);
            }
            $fileFolder->delete();
        });

        return back();
    }

    private function authorizeEditor(Request $request, Workspace $workspace): void
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
    }

    private function validateParent(Workspace $workspace, ?int $parentId, ?int $folderId = null): void
    {
        $seen = [];
        while ($parentId !== null) {
            if ($parentId === $folderId || isset($seen[$parentId])) {
                throw ValidationException::withMessages(['parent_id' => 'Ungültiger Zielordner.']);
            }
            $seen[$parentId] = true;
            $parentId = FileFolder::query()->where('workspace_id', $workspace->id)->findOrFail($parentId)->parent_id;
        }
    }
}
