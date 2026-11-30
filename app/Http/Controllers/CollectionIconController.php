<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateCollectionIconRequest;
use App\Models\Collection;
use App\Models\Workspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CollectionIconController extends Controller
{
    public function update(UpdateCollectionIconRequest $request, Workspace $workspace, Collection $collection): RedirectResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validated();
        $oldPath = $collection->icon_path;

        if ($data['icon_type'] === 'upload') {
            $file = $request->file('icon_file');
            if ($file->getMimeType() === 'image/svg+xml' && preg_match('/<\/?(script|iframe|object|embed|foreignObject)|on[a-z]+\s*=|javascript\s*:/i', $file->get())) {
                return back()->withErrors(['icon_file' => 'Die SVG-Datei enthält nicht erlaubte aktive Inhalte.']);
            }
            $path = $file->store('collection-icons', 'local');
            abort_unless(is_string($path), 500, 'Das Icon konnte nicht gespeichert werden.');
            $collection->forceFill(['icon_type' => 'upload', 'icon' => null, 'icon_path' => $path])->save();
        } else {
            $collection->forceFill(['icon_type' => $data['icon_type'], 'icon' => $data['icon'], 'icon_path' => null])->save();
        }

        if ($oldPath) {
            Storage::disk('local')->delete($oldPath);
        }

        return back();
    }

    public function show(Workspace $workspace, Collection $collection): StreamedResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless(request()->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        abort_unless($collection->icon_type === 'upload' && $collection->icon_path && Storage::disk('local')->exists($collection->icon_path), 404);

        return Storage::disk('local')->response($collection->icon_path, headers: ['X-Content-Type-Options' => 'nosniff']);
    }
}
