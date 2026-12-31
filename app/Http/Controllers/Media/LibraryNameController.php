<?php

namespace App\Http\Controllers\Media;

use App\Http\Controllers\Controller;
use App\Models\MediaAsset;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class LibraryNameController extends Controller
{
    public function media(Request $request, Workspace $workspace, MediaAsset $mediaAsset): RedirectResponse
    {
        return $this->rename($request, $workspace, $mediaAsset);
    }

    public function file(Request $request, Workspace $workspace, WorkspaceFile $workspaceFile): RedirectResponse
    {
        return $this->rename($request, $workspace, $workspaceFile);
    }

    private function rename(Request $request, Workspace $workspace, MediaAsset|WorkspaceFile $item): RedirectResponse
    {
        abort_unless($workspace->id === $item->workspace_id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);

        $data = $request->validate(['name' => ['required', 'string', 'max:255', 'not_regex:~[\\\\/\x00-\x1f\x7f]~u']], [
            'name.*' => __('library.invalid_filename'),
        ]);
        $name = trim($data['name']);
        $extension = pathinfo($item->original_name, PATHINFO_EXTENSION);
        if (pathinfo($name, PATHINFO_EXTENSION) !== $extension || trim(pathinfo($name, PATHINFO_FILENAME), ' .') === '' || str_ends_with($name, '.')) {
            throw ValidationException::withMessages(['name' => __('library.invalid_filename')]);
        }

        $item->update(['original_name' => $name]);

        return back();
    }
}
