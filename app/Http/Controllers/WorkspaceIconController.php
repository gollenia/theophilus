<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateWorkspaceIconRequest;
use App\Models\Workspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class WorkspaceIconController extends Controller
{
    public function update(UpdateWorkspaceIconRequest $request, Workspace $workspace): RedirectResponse
    {
        $data = $request->validated();

        if ($data['icon_type'] === 'upload') {
            $file = $request->file('icon_file');

            if ($file->getMimeType() === 'image/svg+xml' && preg_match('/<\/?(script|iframe|object|embed|foreignObject)|on[a-z]+\s*=|javascript\s*:/i', $file->get())) {
                return back()->withErrors(['icon_file' => 'Die SVG-Datei enthält nicht erlaubte aktive Inhalte.']);
            }

            if ($workspace->icon_path) {
                Storage::disk('local')->delete($workspace->icon_path);
            }

            $workspace->forceFill([
                'icon_type' => 'upload',
                'icon' => null,
                'icon_path' => $file->store('workspace-icons', 'local'),
            ])->save();
        } else {
            if ($workspace->icon_path) {
                Storage::disk('local')->delete($workspace->icon_path);
            }

            $workspace->update([
                'icon_type' => $data['icon_type'],
                'icon' => $data['icon'],
                'icon_path' => null,
            ]);
        }

        return back();
    }

    public function show(Workspace $workspace): StreamedResponse
    {
        abort_unless(request()->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        abort_unless($workspace->icon_type === 'upload' && $workspace->icon_path && Storage::disk('local')->exists($workspace->icon_path), 404);

        return Storage::disk('local')->response($workspace->icon_path);
    }
}
