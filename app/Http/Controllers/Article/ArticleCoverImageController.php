<?php

namespace App\Http\Controllers\Article;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateArticleCoverImageRequest;
use App\Jobs\GenerateImageVariants;
use App\Models\Article;
use App\Models\MediaAsset;
use App\Models\MediaFolder;
use App\Models\Workspace;
use App\Services\ImageVariants;
use App\Services\StoredFileResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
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
            $article = Article::query()->whereKey($article->id)->lockForUpdate()->firstOrFail();
            $focus = $article->cover_media_id === $asset->id ? [] : ['cover_focus_x' => 50, 'cover_focus_y' => 50];
            $article->forceFill(['cover_media_id' => $asset->id, 'cover_image_path' => $asset->path, ...$focus])->save();
        });

        return back();
    }

    public function store(UpdateArticleCoverImageRequest $request, Workspace $workspace, Article $article): RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('update', $article);
        if ($request->filled('folder_id')) {
            abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        }
        $path = $request->file('image')->store('article-cover-images', config('filesystems.content_disk'));
        if ($path === false) {
            throw new RuntimeException('Das Bild konnte nicht gespeichert werden.');
        }

        try {
            $image = $request->file('image');
            DB::transaction(function () use ($workspace, $request, $image, $path, $article): void {
                Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
                $folderId = $request->validated('folder_id');
                if ($folderId !== null) {
                    MediaFolder::query()->where('workspace_id', $workspace->id)->findOrFail($folderId);
                }
                $asset = MediaAsset::query()->create([
                    'folder_id' => $folderId,
                    'workspace_id' => $workspace->id,
                    'uploaded_by' => $request->user()->id,
                    'path' => $path,
                    'original_name' => $image->getClientOriginalName(),
                    'mime_type' => $image->getMimeType(),
                    'size' => $image->getSize(),
                ]);
                $article = Article::query()->whereKey($article->id)->lockForUpdate()->firstOrFail();
                $article->forceFill(['cover_image_path' => $path, 'cover_media_id' => $asset->id, 'cover_focus_x' => 50, 'cover_focus_y' => 50])->save();
                GenerateImageVariants::dispatch($asset->id)->afterCommit();
            });
        } catch (Throwable $exception) {
            Storage::disk(config('filesystems.content_disk'))->delete($path);
            throw $exception;
        }

        return back();
    }

    public function show(Request $request, Workspace $workspace, Article $article, ImageVariants $variants, StoredFileResponse $fileResponse): StreamedResponse|RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);
        abort_unless(is_string($article->cover_image_path) && $article->cover_image_path !== '', 404);

        $size = $request->validate(['size' => ['nullable', Rule::in(array_keys(ImageVariants::MAX_DIMENSIONS))]])['size'] ?? null;
        $imagePath = $variants->path($article->cover_image_path, $size);
        abort_unless(is_string($imagePath), 404);

        return $size === null
            ? Storage::disk(config('filesystems.content_disk'))->response($imagePath, null, ['Cache-Control' => 'private, no-cache', 'X-Content-Type-Options' => 'nosniff'])
            : $fileResponse->image($article->cover_image_path, $imagePath);
    }

    public function focus(Request $request, Workspace $workspace, Article $article): RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('update', $article);
        $data = $request->validate([
            'x' => ['required', 'integer', 'between:0,100'],
            'y' => ['required', 'integer', 'between:0,100'],
            'cover_media_id' => ['present', 'nullable', 'integer'],
        ]);
        DB::transaction(function () use ($article, $data): void {
            $current = Article::query()->whereKey($article->id)->lockForUpdate()->firstOrFail();
            $expectedId = $data['cover_media_id'] === null ? null : (int) $data['cover_media_id'];
            if (! $current->cover_image_path || $current->cover_media_id !== $expectedId) {
                throw ValidationException::withMessages(['focus' => 'Das Bild wurde inzwischen geändert. Bitte lade die Seite neu.']);
            }
            $current->forceFill(['cover_focus_x' => $data['x'], 'cover_focus_y' => $data['y']])->save();
        });

        return back();
    }

    public function destroy(Workspace $workspace, Article $article): RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('update', $article);
        DB::transaction(function () use ($article): void {
            $current = Article::query()->whereKey($article->id)->lockForUpdate()->firstOrFail();
            $current->forceFill(['cover_image_path' => null, 'cover_media_id' => null, 'cover_focus_x' => 50, 'cover_focus_y' => 50])->save();
        });

        return back();
    }
}
