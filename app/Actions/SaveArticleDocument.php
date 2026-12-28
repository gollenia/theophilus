<?php

namespace App\Actions;

use App\Events\DocumentUpdated;
use App\Models\Article;
use App\Models\ArticleDocument;
use App\Models\MediaAsset;
use App\Models\OAuthUser;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use App\Services\AudioBlockReferences;
use App\Services\WorkspaceFileUsage;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SaveArticleDocument
{
    public function __construct(
        private NormalizeDocumentText $normalizeText,
        private WorkspaceFileUsage $fileUsage,
        private AudioBlockReferences $audioReferences,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     * @return array{conflict: true, document: ArticleDocument|null}|array{conflict: false, document: ArticleDocument}
     */
    public function handle(Article $article, User|OAuthUser $user, array $data): array
    {
        if (! is_array($data['content'] ?? null) || (! is_int($data['content_version'] ?? null) && ! is_string($data['content_version'] ?? null))) {
            throw ValidationException::withMessages(['content' => 'Das Dokument konnte nicht gespeichert werden.']);
        }

        return DB::transaction(function () use ($article, $user, $data): array {
            Workspace::query()->whereKey($article->workspace_id)->lockForUpdate()->firstOrFail();
            $assetIds = $this->documentMediaIds($data['content']);
            if (MediaAsset::query()->where('workspace_id', $article->workspace_id)->whereIn('id', $assetIds)->count() !== count($assetIds)) {
                throw ValidationException::withMessages(['content' => 'Ein verwendetes Medium ist nicht mehr verfügbar.']);
            }
            Article::query()->whereKey($article->getKey())->lockForUpdate()->firstOrFail();
            $document = $article->document()->lockForUpdate()->first();
            $existingContent = $document === null ? [] : ($document->content ?? []);
            app(DocumentTags::class)->validateLabels($data['content'], $existingContent, $article->workspace_id, $user);
            if (! $user->workspaces()->whereKey($article->workspace_id)->exists()) {
                if ($article->collection_id) {
                    $existingBlocks = SharedArticleProperties::blocks($existingContent);
                    foreach (SharedArticleProperties::blocks($data['content']) as $block) {
                        if (! in_array($block, $existingBlocks, true)) {
                            throw ValidationException::withMessages(['content' => __('library.shared_property_readonly')]);
                        }
                    }
                }
                $newAssetIds = array_diff($assetIds, $this->documentMediaIds($existingContent));
                if ($newAssetIds !== [] && MediaAsset::query()->whereIn('id', $newAssetIds)->where('uploaded_by', $user->id)->count() !== count($newAssetIds)) {
                    throw ValidationException::withMessages(['content' => 'Du kannst keine fremden Medien aus diesem Workspace hinzufügen.']);
                }
            }
            $fileIds = $this->fileUsage->ids($data['content']);
            if (WorkspaceFile::query()->where('workspace_id', $article->workspace_id)->whereIn('id', $fileIds)->count() !== count($fileIds)) {
                throw ValidationException::withMessages(['content' => 'Eine verwendete Datei ist nicht mehr verfügbar.']);
            }
            if ($fileIds !== [] && ! $user->workspaces()->whereKey($article->workspace_id)->exists()
                && array_diff($fileIds, $this->fileUsage->ids($existingContent)) !== []) {
                throw ValidationException::withMessages(['content' => 'Du kannst keine Dateien aus diesem Workspace hinzufügen.']);
            }
            if ($document === null) {
                if ($data['content_version'] !== 1) {
                    return ['conflict' => true, 'document' => null];
                }
                $document = $article->document()->create([
                    'content' => $this->normalizeText->handle($data['content']),
                    'content_version' => 2,
                ]);
            } else {
                if ($document->content_version !== $data['content_version']) {
                    return ['conflict' => true, 'document' => $document];
                }
                $document->update(['content' => $this->normalizeText->handle($data['content']), 'content_version' => $document->content_version + 1]);
            }

            $this->audioReferences->removeUnlinked($article->id, $data['content']);
            broadcast(new DocumentUpdated($article->id, $document->content_version))->toOthers();

            return ['conflict' => false, 'document' => $document];
        });
    }

    /**
     * @param  array<mixed>  $nodes
     * @return list<int>
     */
    private function documentMediaIds(array $nodes): array
    {
        $ids = [];
        foreach ($nodes as $node) {
            if (! is_array($node)) {
                continue;
            }
            if (($node['type'] ?? null) === 'img' && is_numeric($node['asset_id'] ?? null)) {
                $ids[] = (int) $node['asset_id'];
            }
            if (is_array($node['children'] ?? null)) {
                $ids = [...$ids, ...$this->documentMediaIds($node['children'])];
            }
        }

        return array_values(array_unique($ids));
    }
}
