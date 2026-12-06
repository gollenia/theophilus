<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateArticleCoverImageRequest;
use App\Models\Article;
use App\Models\MediaAsset;
use App\Models\Workspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class ArticleCoverImageController extends Controller
{
    public function select(Request $request, Workspace $workspace, Article $article): RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('update', $article);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        $data = $request->validate(['media_asset_id' => ['required', 'integer']]);

        DB::transaction(function () use ($workspace, $article, $data): void {
            Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            $asset = MediaAsset::query()->where('workspace_id', $workspace->id)->whereKey($data['media_asset_id'])->firstOrFail();
            $article->forceFill(['cover_media_id' => $asset->id, 'cover_image_path' => $asset->path])->save();
        });

        return back();
    }

    public function store(UpdateArticleCoverImageRequest $request, Workspace $workspace, Article $article): RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('update', $article);
        $path = $request->file('image')->store('article-cover-images', 'local');
        if ($path === false) {
            throw new RuntimeException('Das Bild konnte nicht gespeichert werden.');
        }

        try {
            $image = $request->file('image');
            DB::transaction(function () use ($workspace, $request, $image, $path, $article): void {
                Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
                $asset = MediaAsset::query()->create([
                    'workspace_id' => $workspace->id,
                    'uploaded_by' => $request->user()->id,
                    'path' => $path,
                    'original_name' => $image->getClientOriginalName(),
                    'mime_type' => $image->getMimeType(),
                    'size' => $image->getSize(),
                ]);
                $article->forceFill(['cover_image_path' => $path, 'cover_media_id' => $asset->id])->save();
            });
        } catch (Throwable $exception) {
            Storage::disk('local')->delete($path);
            throw $exception;
        }

        return back();
    }

    public function show(Workspace $workspace, Article $article): StreamedResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);
        abort_unless($article->cover_image_path && Storage::disk('local')->exists($article->cover_image_path), 404);

        return Storage::disk('local')->response($article->cover_image_path, null, ['Cache-Control' => 'private, no-cache', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function destroy(Workspace $workspace, Article $article): RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('update', $article);
        $article->forceFill(['cover_image_path' => null, 'cover_media_id' => null])->save();

        return back();
    }
}
