<?php

namespace App\Services;

use App\Models\Article;
use App\Models\ArticleShare;
use App\Models\MediaAsset;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class AdoptSharedArticle
{
    /** @var list<string> */
    private array $copiedFiles = [];

    /** @var array<int, positive-int> */
    private array $mediaIds = [];

    /** @var array<int, int> */
    private array $fileIds = [];

    /** @var array<int, MediaAsset> */
    private array $assets = [];

    /** @var array<int, WorkspaceFile> */
    private array $files = [];

    public function copy(Article $source, Workspace $target, User $user): Article
    {
        $this->copiedFiles = $this->mediaIds = $this->fileIds = [];

        try {
            return DB::transaction(function () use ($source, $target, $user): Article {
                $target = Workspace::query()->whereKey($target->id)->lockForUpdate()->firstOrFail();
                abort_unless($user->workspaces()->whereKey($target->id)->wherePivot('role', 'owner')->exists(), 403);
                $source = Article::query()->whereKey($source->id)->where('is_template', false)->lockForUpdate()->firstOrFail();
                $share = ArticleShare::query()->where('article_id', $source->id)->where('recipient_user_id', $user->id)
                    ->whereNotNull('accepted_at')->lockForUpdate()->firstOrFail();
                $source->load('document');
                $content = $source->document->content ?? [];
                $mediaIds = (new MediaAssetUsage)->ids($content);
                if ($source->cover_media_id) {
                    $mediaIds[] = $source->cover_media_id;
                }
                $fileIds = (new WorkspaceFileUsage)->ids($content);
                $this->assets = $mediaIds ? MediaAsset::query()->where('workspace_id', $source->workspace_id)
                    ->whereKey($mediaIds)->get()->keyBy('id')->all() : [];
                $this->files = $fileIds ? WorkspaceFile::query()->where('workspace_id', $source->workspace_id)
                    ->whereKey($fileIds)->get()->keyBy('id')->all() : [];

                $copy = $source->replicate(['slug']);
                $copy->setRelations([]);
                $copy->workspace_id = $target->id;
                $copy->collection_id = null;
                $copy->created_by = $user->id;
                $copy->updated_by = $user->id;
                $copy->icon_path = $this->copyFile($source->icon_path);
                $copy->cover_image_path = $source->cover_media_id ? null : $this->copyFile($source->cover_image_path);
                $copy->cover_media_id = $source->cover_media_id ? $this->copyMedia((int) $source->cover_media_id, $target, $user) : null;
                $copy->save();

                if ($source->document) {
                    $document = $source->document->replicate();
                    $document->setRelation('article', $copy);
                    $document->article_id = $copy->id;
                    $document->content = $this->copyContent($source->document->content ?? [], $target, $user);
                    $document->content_version = 1;
                    $document->save();
                }
                $copy->navigationNode()->forceCreate([
                    'workspace_id' => $target->id,
                    'parent_id' => null,
                    'position' => ($target->navigationNodes()->whereNull('parent_id')->max('position') ?? -1) + 1,
                ]);
                $share->delete();

                return $copy;
            });
        } catch (Throwable $exception) {
            Storage::disk(config('filesystems.content_disk'))->delete($this->copiedFiles);
            throw $exception;
        }
    }

    /**
     * @param  array<array-key, mixed>  $content
     * @return array<array-key, mixed>
     */
    private function copyContent(array $content, Workspace $target, User $user): array
    {
        foreach ($content as &$node) {
            if (! is_array($node)) {
                continue;
            }
            if (($node['type'] ?? null) === 'img' && is_numeric($node['asset_id'] ?? null)) {
                $node['asset_id'] = $this->copyMedia((int) $node['asset_id'], $target, $user);
            }
            if (in_array($node['type'] ?? null, ['file', 'audio'], true) && is_numeric($node['file_id'] ?? null)) {
                $node['file_id'] = $this->copyWorkspaceFile((int) $node['file_id'], $target, $user);
            }
            if (isset($node['children']) && is_array($node['children'])) {
                $node['children'] = $this->copyContent($node['children'], $target, $user);
            }
        }

        return $content;
    }

    /** @return positive-int */
    private function copyMedia(int $id, Workspace $target, User $user): int
    {
        if (isset($this->mediaIds[$id])) {
            return $this->mediaIds[$id];
        }
        $asset = $this->assets[$id]
            ?? throw new RuntimeException('Ein Bild ist nicht mehr verfügbar.');
        $userId = $user->id;
        if ($userId < 1) {
            throw new RuntimeException('Der Benutzer ist nicht verfügbar.');
        }
        $copy = $asset->replicate();
        $copy->workspace_id = $target->id;
        $copy->article_id = null;
        $copy->folder_id = null;
        $copy->uploaded_by = $userId;
        $copy->path = $this->copyFile($asset->path);
        $copy->save();

        if ($copy->id < 1) {
            throw new RuntimeException('Das Bild konnte nicht gespeichert werden.');
        }

        return $this->mediaIds[$id] = $copy->id;
    }

    private function copyWorkspaceFile(int $id, Workspace $target, User $user): int
    {
        if (isset($this->fileIds[$id])) {
            return $this->fileIds[$id];
        }
        $file = $this->files[$id]
            ?? throw new RuntimeException('Eine Datei ist nicht mehr verfügbar.');
        $userId = $user->id;
        if ($userId < 1) {
            throw new RuntimeException('Der Benutzer ist nicht verfügbar.');
        }
        $copy = $file->replicate();
        $copy->workspace_id = $target->id;
        $copy->folder_id = null;
        $copy->uploaded_by = $userId;
        $copy->path = $this->copyFile($file->path);
        $copy->save();

        return $this->fileIds[$id] = $copy->id;
    }

    private function copyFile(?string $path): ?string
    {
        if (! $path) {
            return null;
        }
        $copy = dirname($path).'/'.Str::uuid().'.'.pathinfo($path, PATHINFO_EXTENSION);
        if (! Storage::disk(config('filesystems.content_disk'))->copy($path, $copy)) {
            throw new RuntimeException('Eine Datei konnte nicht kopiert werden.');
        }
        $this->copiedFiles[] = $copy;

        return $copy;
    }
}
