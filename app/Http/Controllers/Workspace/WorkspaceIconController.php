<?php

namespace App\Http\Controllers\Workspace;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateWorkspaceIconRequest;
use App\Models\Workspace;
use App\Services\IconResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class WorkspaceIconController extends Controller
{
    public function update(UpdateWorkspaceIconRequest $request, Workspace $workspace): RedirectResponse
    {
        $data = $request->validated();
        $oldPath = $workspace->icon_path;

        if ($data['icon_type'] === 'upload') {
            $file = $request->file('icon_file');

            if ($file->getMimeType() === 'image/svg+xml') {
                $contents = $file->get();
                if ($contents === false) {
                    return back()->withErrors(['icon_file' => 'Die SVG-Datei konnte nicht gelesen werden.']);
                }
                if (preg_match('/<\/?(script|iframe|object|embed|foreignObject)|on[a-z]+\s*=|javascript\s*:/i', $contents)) {
                    return back()->withErrors(['icon_file' => 'Die SVG-Datei enthält nicht erlaubte aktive Inhalte.']);
                }
            }

            $path = $file->store('workspace-icons', config('filesystems.content_disk'));
            throw_unless(is_string($path), RuntimeException::class, 'Das Icon konnte nicht gespeichert werden.');
            try {
                $saved = $workspace->forceFill([
                    'icon_type' => 'upload',
                    'icon' => null,
                    'icon_path' => $path,
                ])->save();
                throw_unless($saved, RuntimeException::class, 'Das Icon konnte nicht aktualisiert werden.');
            } catch (Throwable $exception) {
                Storage::disk(config('filesystems.content_disk'))->delete($path);
                throw $exception;
            }
        } else {
            $saved = $workspace->forceFill([
                'icon_type' => $data['icon_type'],
                'icon' => $data['icon'],
                'icon_path' => null,
            ])->save();
            throw_unless($saved, RuntimeException::class, 'Das Icon konnte nicht aktualisiert werden.');
        }

        if ($oldPath) {
            Storage::disk(config('filesystems.content_disk'))->delete($oldPath);
        }

        return back();
    }

    public function show(Workspace $workspace, IconResponse $iconResponse): Response|StreamedResponse
    {
        abort_unless(request()->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        abort_unless($workspace->icon_type === 'upload' && $workspace->icon_path && Storage::disk(config('filesystems.content_disk'))->exists($workspace->icon_path), 404);

        return $iconResponse->show($workspace->icon_path);
    }
}
