<?php

namespace App\Http\Controllers\Media;

use App\Http\Controllers\Controller;
use App\Jobs\GenerateImageVariants;
use App\Models\Article;
use App\Models\MediaAsset;
use App\Models\MediaFolder;
use App\Models\Workspace;
use App\Services\ImageVariants;
use App\Services\MediaAssetUsage;
use App\Services\StoredFileResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MediaAssetController extends Controller
{
    public function options(Request $request, Workspace $workspace): JsonResponse
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists(), 403);

        return response()->json(['folders' => MediaFolder::query()->where('workspace_id', $workspace->id)->orderBy('name')->get(['id', 'name', 'parent_id']), 'assets' => MediaAsset::query()->where('workspace_id', $workspace->id)
            ->latest()->get(['id', 'original_name', 'folder_id'])->map(fn (MediaAsset $asset): array => [
                'id' => $asset->id,
                'name' => $asset->original_name,
                'folder_id' => $asset->folder_id,
            ])]);
    }

    public function index(Request $request, Workspace $workspace, MediaAssetUsage $usage): Response
    {
        $memberships = $request->user()->workspaces()
            ->orderBy('name')
            ->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color']);
        $activeWorkspace = $memberships->firstWhere('id', $workspace->id);
        abort_unless($activeWorkspace !== null, 403);

        $summaries = $memberships->map(fn (Workspace $item): array => [
            'id' => $item->id,
            'name' => $item->name,
            'description' => $item->description,
            'slug' => $item->slug,
            'icon' => $item->icon,
            'icon_type' => $item->icon_type, 'color' => $item->color,
            'role' => $item->getRelationValue('pivot')->role,
        ]);

        $articles = Article::withTrashed()->where('workspace_id', $workspace->id)
            ->select(['id', 'title', 'cover_media_id', 'deleted_at'])
            ->with('document:id,article_id,content')->lazyById(100);
        $usages = $usage->byArticle($articles);
        $assets = MediaAsset::query()->where('workspace_id', $workspace->id)
            ->latest()->get()
            ->map(fn (MediaAsset $asset): array => [
                'kind' => 'asset',
                'id' => $asset->id,
                'name' => $asset->original_name,
                'folder_id' => $asset->folder_id,
                'mime_type' => $asset->mime_type,
                'size' => $asset->size,
                'created_at' => $asset->created_at,
                'usages' => $usages[$asset->id] ?? [],
            ]);

        $assets = $assets->values();

        return Inertia::render('media/index', [
            'workspace' => $summaries->firstWhere('id', $workspace->id),
            'workspaces' => $summaries,
            'articles' => $workspace->navigationTree(),
            'assets' => $assets,
            'folders' => MediaFolder::query()->where('workspace_id', $workspace->id)->orderBy('name')->get(['id', 'name', 'parent_id']),
        ]);
    }

    public function move(Request $request, Workspace $workspace, MediaAsset $mediaAsset): RedirectResponse
    {
        abort_unless($workspace->id === $mediaAsset->workspace_id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate(['folder_id' => ['present', 'nullable', 'integer']]);
        DB::transaction(function () use ($workspace, $mediaAsset, $data): void {
            Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            if ($data['folder_id'] !== null) {
                MediaFolder::query()->where('workspace_id', $workspace->id)->findOrFail($data['folder_id']);
            }
            $mediaAsset->update(['folder_id' => $data['folder_id']]);
        });

        return back();
    }

    public function destroy(Request $request, Workspace $workspace, MediaAsset $mediaAsset, MediaAssetUsage $usage, ImageVariants $variants): RedirectResponse
    {
        abort_unless($workspace->id === $mediaAsset->workspace_id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);

        return DB::transaction(function () use ($workspace, $mediaAsset, $usage, $variants): RedirectResponse {
            Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            $asset = MediaAsset::query()->whereKey($mediaAsset->id)->lockForUpdate()->firstOrFail();
            if ($usage->articles($asset)->isNotEmpty()) {
                return back()->withErrors(['media' => __('library.media_used')]);
            }
            $path = $asset->path;
            $asset->delete();
            DB::afterCommit(function () use ($path, $variants): void {
                $variants->delete($path);
                Storage::disk(config('filesystems.content_disk'))->delete($path);
            });

            return back();
        });
    }

    public function upload(Request $request, Workspace $workspace): RedirectResponse
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $this->uploadImage($request, $workspace);

        return back();
    }

    private function uploadImage(Request $request, Workspace $workspace): MediaAsset
    {
        $data = $request->validate(['folder_id' => ['nullable', 'integer']]);
        $asset = null;
        try {
            return DB::transaction(function () use ($request, $workspace, $data, &$asset): MediaAsset {
                Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
                if (($data['folder_id'] ?? null) !== null) {
                    MediaFolder::query()->where('workspace_id', $workspace->id)->findOrFail($data['folder_id']);
                }
                $asset = $this->saveImage($request, $workspace, $data['folder_id'] ?? null);

                return $asset;
            });
        } catch (\Throwable $exception) {
            if ($asset) {
                Storage::disk(config('filesystems.content_disk'))->delete($asset->path);
            }
            throw $exception;
        }
    }

    public function preview(Request $request, Workspace $workspace, MediaAsset $mediaAsset, ImageVariants $variants, StoredFileResponse $fileResponse): StreamedResponse|RedirectResponse
    {
        abort_unless($mediaAsset->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        $size = $request->validate(['size' => ['nullable', Rule::in(array_keys(ImageVariants::MAX_DIMENSIONS))]])['size'] ?? null;
        $imagePath = $variants->path($mediaAsset->path, $size);
        abort_unless(is_string($imagePath), 404);

        return $size === null
            ? Storage::disk(config('filesystems.content_disk'))->response($imagePath, null, ['Cache-Control' => 'private, no-cache', 'X-Content-Type-Options' => 'nosniff'])
            : $fileResponse->image($mediaAsset->path, $imagePath, $mediaAsset->mime_type);
    }

    public function store(Request $request, Workspace $workspace, Article $article): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('update', $article);
        if ($request->filled('folder_id')) {
            abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        }
        $asset = $this->uploadImage($request, $workspace);

        return response()->json(['id' => $asset->id], 201);
    }

    private function saveImage(Request $request, Workspace $workspace, ?int $folderId = null): MediaAsset
    {
        $request->validate(['image' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240']]);
        $image = $request->file('image');
        $path = $image->store('media-assets', config('filesystems.content_disk'));
        if ($path === false) {
            throw new RuntimeException(__('library.image_failed'));
        }
        try {
            $asset = MediaAsset::query()->create(['workspace_id' => $workspace->id, 'folder_id' => $folderId, 'uploaded_by' => $request->user()->id, 'path' => $path, 'original_name' => $image->getClientOriginalName(), 'mime_type' => $image->getMimeType(), 'size' => $image->getSize()]);
        } catch (\Throwable $exception) {
            Storage::disk(config('filesystems.content_disk'))->delete($path);
            throw $exception;
        }
        GenerateImageVariants::dispatch($asset->id)->afterCommit();

        return $asset;
    }

    public function show(Request $request, Workspace $workspace, Article $article, MediaAsset $mediaAsset, ImageVariants $variants, StoredFileResponse $fileResponse): StreamedResponse|RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id && $mediaAsset->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists()
            || $mediaAsset->uploaded_by === $request->user()->id
            // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
            || $this->containsAsset($article->document?->content ?? [], $mediaAsset->id), 404);
        $size = $request->validate(['size' => ['nullable', Rule::in(array_keys(ImageVariants::MAX_DIMENSIONS))]])['size'] ?? null;
        $imagePath = $variants->path($mediaAsset->path, $size);
        abort_unless(is_string($imagePath), 404);

        return $size === null
            ? Storage::disk(config('filesystems.content_disk'))->response($imagePath, null, ['Cache-Control' => 'private, no-cache', 'X-Content-Type-Options' => 'nosniff'])
            : $fileResponse->image($mediaAsset->path, $imagePath, $mediaAsset->mime_type);
    }

    /** @param array<mixed> $nodes */
    private function containsAsset(array $nodes, int $id): bool
    {
        foreach ($nodes as $node) {
            if (! is_array($node)) {
                continue;
            }
            if (($node['type'] ?? null) === 'img' && is_numeric($node['asset_id'] ?? null) && (int) $node['asset_id'] === $id) {
                return true;
            }
            if (isset($node['children']) && is_array($node['children']) && $this->containsAsset($node['children'], $id)) {
                return true;
            }
        }

        return false;
    }
}
