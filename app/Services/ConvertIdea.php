<?php

namespace App\Services;

use App\Models\Article;
use App\Models\Idea;
use App\Models\NavigationNode;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ConvertIdea
{
    /** @return Builder<NavigationNode> */
    public function parents(Workspace $workspace): Builder
    {
        return $workspace->navigationNodes()->getQuery()
            ->join('articles', 'articles.id', '=', 'navigation_nodes.navigable_id')
            ->where('navigation_nodes.navigable_type', Article::class)
            ->where('articles.workspace_id', $workspace->id)
            ->whereNull('articles.deleted_at')->where('articles.is_template', false)
            ->select(['navigation_nodes.id', 'articles.title']);
    }

    public function handle(Idea $idea, int $version, Workspace $workspace, string $title, ?int $parentId): Article
    {
        return DB::transaction(function () use ($idea, $version, $workspace, $title, $parentId): Article {
            $current = $idea->locked($version);
            abort_if($current->title === '', 422, 'Die Idee ist leer.');
            if ($parentId !== null) {
                $this->parents($workspace)->whereKey($parentId)->firstOrFail();
            }
            $files = $current->audios()->get()->keyBy('id');
            $mapped = [];
            $content = $current->content;
            foreach ($content as $index => $block) {
                if ($block['type'] !== 'idea_audio') {
                    continue;
                }
                $id = $block['file_id'];
                if (! isset($mapped[$id])) {
                    $file = $files->get($id);
                    abort_unless($file && Storage::disk(config('filesystems.content_disk'))->exists($file->path), 422, 'Die Audiodatei fehlt.');
                    $mapped[$id] = WorkspaceFile::query()->create([
                        'workspace_id' => $workspace->id, 'uploaded_by' => $current->user_id,
                        ...$file->only(['original_name', 'size', 'mime_type', 'path']),
                    ])->id;
                }
                $content[$index]['type'] = 'audio';
                $content[$index]['file_id'] = $mapped[$id];
            }
            $article = new Article(['title' => $title]);
            $article->created_by = $article->updated_by = $current->user_id;
            $workspace->articles()->save($article);
            $article->document()->create(['content' => $content]);
            $workspace->navigationNodes()->create([
                'navigable_type' => Article::class, 'navigable_id' => $article->id, 'parent_id' => $parentId,
                'position' => $workspace->navigationNodes()->where('parent_id', $parentId)->count(),
            ]);
            $current->discard(array_keys($mapped));

            return $article;
        });
    }
}
