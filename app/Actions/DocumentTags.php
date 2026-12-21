<?php

namespace App\Actions;

use App\Models\ArticleDocument;
use App\Models\OAuthUser;
use App\Models\Tag;
use App\Models\TagLink;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DocumentTags
{
    /** @param array<mixed> $content
     * @return array<string,string>
     */
    public function blocks(array $content): array
    {
        $blocks = [];
        foreach ($content as $node) {
            if (is_array($node) && is_string($node['id'] ?? null)) {
                $blocks[$node['id']] = $this->text($node);
            }
        }

        return $blocks;
    }

    /** @param array<mixed> $node */
    private function text(array $node): string
    {
        if (is_string($node['text'] ?? null)) {
            return $node['text'];
        }
        $text = '';
        foreach (is_array($node['children'] ?? null) ? $node['children'] : [] as $child) {
            if (is_array($child)) {
                $text .= $this->text($child);
            }
        }

        return $text;
    }

    /** @param array<mixed> $node
     * @return list<int>
     */
    private function labels(array $node): array
    {
        if (($node['type'] ?? null) === 'tag_label' && is_int($node['tagId'] ?? null)) {
            return [$node['tagId']];
        }
        $ids = [];
        foreach (is_array($node['children'] ?? null) ? $node['children'] : [] as $child) {
            if (is_array($child)) {
                array_push($ids, ...$this->labels($child));
            }
        }

        return $ids;
    }

    /** @param array<mixed> $content
     * @param  array<mixed>  $previous
     */
    public function validateLabels(array $content, array $previous, int $workspaceId, User|OAuthUser $user): void
    {
        $current = $this->labels(['children' => $content]);
        $before = $this->labels(['children' => $previous]);
        if ($current === $before) {
            return;
        }
        $old = array_count_values($before);
        $added = array_filter(array_count_values($current), fn (int $count, int $id) => $count > ($old[$id] ?? 0), ARRAY_FILTER_USE_BOTH);
        if ($added === []) {
            return;
        }
        if (! $user->workspaces()->whereKey($workspaceId)->wherePivotIn('role', ['owner', 'editor'])->exists()
            || count($added) !== $this->names(array_keys($added), $workspaceId)->count()) {
            throw ValidationException::withMessages(['content' => 'Ein eingefügter Tag ist für diesen Workspace nicht verfügbar.']);
        }
    }

    /** @param list<int> $ids
     * @return Collection<int,string>
     */
    private function names(array $ids, int $workspaceId): Collection
    {
        return Tag::query()->whereKey($ids)->whereNull('user_id')
            ->where(fn ($q) => $q->whereNull('workspace_id')->orWhere('workspace_id', $workspaceId))->pluck('name', 'id');
    }

    /** @param array<mixed> $content
     * @return array<mixed>
     */
    public function resolveNames(array $content, int $workspaceId): array
    {
        $ids = $this->labels(['children' => $content]);
        if (! $ids) {
            return $content;
        }
        $names = $this->names($ids, $workspaceId);
        $visit = function (array &$nodes) use (&$visit, $names): void {
            foreach ($nodes as &$node) {
                if (! is_array($node)) {
                    continue;
                }
                if (($node['type'] ?? null) === 'tag_label' && is_int($node['tagId'] ?? null) && isset($names[$node['tagId']])) {
                    $node['label'] = $names[$node['tagId']];
                }
                if (is_array($node['children'] ?? null)) {
                    $visit($node['children']);
                }
            }
        };
        $visit($content);

        return $content;
    }

    public function sync(ArticleDocument $document): void
    {
        $created = $document->wasRecentlyCreated && ! $document->wasChanged('content');
        if (! $created && ! $document->wasChanged('content')) {
            return;
        }
        $content = $document->content ?? [];
        $labels = [];
        foreach ($content as $node) {
            if (! is_array($node) || ! is_string($node['id'] ?? null) || mb_strlen($node['id']) > 255) {
                continue;
            }
            foreach ($this->labels($node) as $position => $tagId) {
                $labels[] = ['article_id' => $document->article_id, 'kind' => 'label', 'block_id' => $node['id'], 'tag_id' => $tagId, 'position' => $position];
            }
        }
        // Fresh copies have no existing anchors to reposition.
        if ($created && ! $labels) {
            return;
        }
        $article = $document->article;
        if (! $article) {
            return;
        }
        $links = TagLink::query()->where('article_id', $article->id)->where('kind', '!=', 'article')->lockForUpdate()->get();
        if (! $labels && $links->isEmpty()) {
            return;
        }
        $ids = $links->pluck('tag_id')->merge(array_column($labels, 'tag_id'))->unique();
        $tags = Tag::query()->whereKey($ids)->get()->keyBy('id');
        $blocks = $this->blocks($content);
        $remove = [];
        $changes = [];
        foreach ($links as $link) {
            $tag = $tags->get($link->tag_id);
            if (! $tag || $link->kind === 'label' || ($tag->workspace_id && $tag->workspace_id !== $article->workspace_id)) {
                $remove[] = $link->id;

                continue;
            }
            if ($link->orphan) {
                continue;
            }
            $text = $blocks[$link->block_id] ?? null;
            if ($link->kind === 'block') {
                if ($text !== null) {
                    $link->excerpt = mb_substr($text, 0, 180);
                } else {
                    $remove[] = $link->id;

                    continue;
                }
            } else {
                $match = $this->find($link, $blocks);
                if ($match) {
                    [$id,$offset] = $match;
                    $link->fill($this->anchor($id, $blocks[$id], $offset, (string) $link->excerpt));
                } elseif ($tag->user_id !== null) {
                    $link->orphan = true;
                } else {
                    $remove[] = $link->id;

                    continue;
                }
            }
            if ($link->isDirty()) {
                $changes[] = $link->getAttributes();
            }
        }
        if ($remove) {
            TagLink::query()->whereKey($remove)->delete();
        }
        if ($changes) {
            DB::table('tag_links')->upsert($changes, ['id'], ['block_id', 'position', 'prefix', 'suffix', 'excerpt', 'orphan']);
        }
        $valid = array_filter($labels, function ($row) use ($tags, $article) {
            $tag = $tags->get($row['tag_id']);

            return $tag && $tag->user_id === null && ($tag->workspace_id === null || $tag->workspace_id === $article->workspace_id);
        });
        if ($valid) {
            DB::table('tag_links')->insert(array_values($valid));
        }
    }

    /** @return array{block_id:string,position:int,excerpt:string,prefix:string,suffix:string,orphan:bool} */
    public function anchor(string $id, string $text, int $offset, string $quote): array
    {
        return ['block_id' => $id, 'position' => $offset, 'excerpt' => $quote, 'prefix' => mb_substr($text, max(0, $offset - 32), min(32, $offset)),
            'suffix' => mb_substr($text, $offset + mb_strlen($quote), 32), 'orphan' => false];
    }

    /** @param array<string,string> $blocks
     * @return array{string,int}|null
     */
    private function find(TagLink $link, array $blocks): ?array
    {
        $quote = (string) $link->excerpt;
        if ($quote === '') {
            return null;
        }
        $candidates = isset($blocks[$link->block_id]) ? [$link->block_id => $blocks[$link->block_id]] : $blocks;
        $only = $context = null;
        $count = $exact = 0;
        foreach ($candidates as $id => $text) {
            $from = 0;
            while (($offset = mb_strpos($text, $quote, $from)) !== false) {
                $from = $offset + 1;
                $count++;
                $only = [(string) $id, $offset];
                $anchor = $this->anchor((string) $id, $text, $offset, $quote);
                if ($anchor['prefix'] === $link->prefix && $anchor['suffix'] === $link->suffix) {
                    $context = $only;
                    if (++$exact > 1) {
                        return null;
                    }
                }
            }
        }

        return $count === 1 ? $only : $context;
    }
}
