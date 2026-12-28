<?php

namespace App\Http\Controllers\Collection;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateResourceIconRequest;
use App\Models\Collection;
use App\Models\Workspace;
use App\Services\IconResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class CollectionIconController extends Controller
{
    public function update(UpdateResourceIconRequest $request, Workspace $workspace, Collection $collection): RedirectResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validated();
        $oldPath = $collection->icon_path;

        if ($data['icon_type'] === 'upload') {
            $file = $request->file('icon_file');
            if ($file->getMimeType() === 'image/svg+xml') {
                $contents = $file->get();
                if ($contents === false) {
                    return back()->withErrors(['icon_file' => __('collections.svg_read')]);
                }
                if (preg_match('/<\/?(script|iframe|object|embed|foreignObject)|on[a-z]+\s*=|javascript\s*:/i', $contents)) {
                    return back()->withErrors(['icon_file' => __('collections.svg_active')]);
                }
            }
            $path = $file->store('collection-icons', config('filesystems.content_disk'));
            abort_unless(is_string($path), 500, __('collections.icon_save'));
            try {
                $saved = $collection->forceFill(['icon_type' => 'upload', 'icon_color' => null, 'icon' => null, 'icon_path' => $path])->save();
                throw_unless($saved, RuntimeException::class, __('collections.icon_update'));
            } catch (Throwable $exception) {
                Storage::disk(config('filesystems.content_disk'))->delete($path);
                throw $exception;
            }
        } else {
            $saved = $collection->forceFill(['icon_type' => $data['icon_type'], 'icon_color' => $data['icon_color'] ?? null, 'icon' => $data['icon'], 'icon_path' => null])->save();
            throw_unless($saved, RuntimeException::class, __('collections.icon_update'));
        }

        if ($oldPath) {
            Storage::disk(config('filesystems.content_disk'))->delete($oldPath);
        }

        return back();
    }

    public function show(Workspace $workspace, Collection $collection, IconResponse $iconResponse): Response|StreamedResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless(request()->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        abort_unless($collection->icon_type === 'upload' && $collection->icon_path && Storage::disk(config('filesystems.content_disk'))->exists($collection->icon_path), 404);

        return $iconResponse->show($collection->icon_path);
    }
}
