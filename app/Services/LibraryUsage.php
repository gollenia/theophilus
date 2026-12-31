<?php

namespace App\Services;

use App\Models\Workspace;
use Illuminate\Support\Facades\DB;

class LibraryUsage
{
    /** @param array<mixed> $content
     * @return array{media_ids:?string,file_ids:?string}
     */
    public static function references(array $content): array
    {
        $media = app(MediaAssetUsage::class)->ids($content);
        $files = app(WorkspaceFileUsage::class)->ids($content);

        return [
            'media_ids' => $media ? json_encode($media, JSON_THROW_ON_ERROR) : null,
            'file_ids' => $files ? json_encode($files, JSON_THROW_ON_ERROR) : null,
        ];
    }

    /** @return array<int,list<array{id:int,title:string,deleted:bool}>> */
    public function byItem(Workspace $workspace, bool $media): array
    {
        $column = $media ? 'article_documents.media_ids' : 'article_documents.file_ids';
        // Include trashed articles and covers even when there is no document.
        $query = DB::table('articles')->where('articles.workspace_id', $workspace->id)
            ->leftJoin('article_documents', 'article_documents.article_id', '=', 'articles.id')
            ->select(['articles.id', 'articles.title', 'articles.deleted_at', $column.' as refs'])
            ->orderBy('articles.id');
        if ($media) {
            $query->addSelect('articles.cover_media_id')
                ->where(fn ($q) => $q->whereNotNull($column)->orWhereNotNull('articles.cover_media_id'));
        } else {
            $query->whereNotNull($column);
        }

        $usages = [];
        foreach ($query->cursor() as $row) {
            $ids = json_decode($row->refs ?? '[]', true, flags: JSON_THROW_ON_ERROR);
            if ($media && $row->cover_media_id !== null) {
                $ids[] = $row->cover_media_id;
            }
            foreach (array_unique($ids) as $id) {
                $usages[$id][] = ['id' => $row->id, 'title' => $row->title, 'deleted' => $row->deleted_at !== null];
            }
        }

        return $usages;
    }
}
