<?php

namespace App\Actions;

use App\Models\Article;
use App\Models\Collection;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class ArticleSearchScope
{
    /**
     * @param  Builder<Article>  $allowed
     * @param  array<string, mixed>  $filters
     */
    public function apply(Builder $allowed, array $filters): void
    {
        if (isset($filters['parent_id'])) {
            $parent = (clone $allowed)->addSelect('workspace_id')->whereKey($filters['parent_id'])->firstOrFail();
            $nodes = $this->subtree($parent);
            $articleIds = [$parent->id];
            $collectionIds = [];
            foreach ($nodes as $node) {
                if ($node->navigable_type === Article::class) {
                    $articleIds[] = $node->navigable_id;
                }
                if ($node->navigable_type === Collection::class) {
                    $collectionIds[] = $node->navigable_id;
                }
            }
            $allowed->where(function (Builder $query) use ($articleIds, $collectionIds): void {
                $query->whereIn('articles.id', $articleIds)->orWhereIn('articles.collection_id', $collectionIds);
            });
        }

        $timezone = $filters['timezone'] ?? config('app.timezone');
        $edited = ($filters['date_field'] ?? 'edited') === 'edited';
        if (isset($filters['date_from'])) {
            $from = CarbonImmutable::createFromFormat('!Y-m-d', $filters['date_from'], $timezone)->utc();
            $allowed->where(function (Builder $query) use ($from, $edited): void {
                $query->where('articles.'.($edited ? 'updated_at' : 'created_at'), '>=', $from);
                if ($edited) {
                    $query->orWhereHas('document', fn (Builder $document) => $document->where('updated_at', '>=', $from));
                }
            });
        }
        if (isset($filters['date_to'])) {
            $until = CarbonImmutable::createFromFormat('!Y-m-d', $filters['date_to'], $timezone)->addDay()->utc();
            $allowed->where('articles.'.($edited ? 'updated_at' : 'created_at'), '<', $until);
            if ($edited) {
                $allowed->whereDoesntHave('document', fn (Builder $document) => $document->where('updated_at', '>=', $until));
            }
        }
    }

    /** @return array<int, \stdClass> */
    private function subtree(Article $parent): array
    {
        $rows = DB::select(<<<'SQL'
            WITH RECURSIVE subtree AS (
                SELECT id, parent_id, navigable_type, navigable_id
                FROM navigation_nodes
                WHERE workspace_id = ? AND navigable_type = ? AND navigable_id = ?
                UNION
                SELECT child.id, child.parent_id, child.navigable_type, child.navigable_id
                FROM navigation_nodes AS child
                INNER JOIN subtree AS parent ON child.parent_id = parent.id
                WHERE child.workspace_id = ?
            )
            SELECT id, parent_id, navigable_type, navigable_id FROM subtree
            SQL, [$parent->workspace_id, Article::class, $parent->id, $parent->workspace_id]);

        $nodes = [];
        $parentIds = [];
        $rootId = null;
        foreach ($rows as $node) {
            $nodes[$node->id] = $node;
            if ($node->navigable_type === Article::class && $node->navigable_id === $parent->id) {
                $rootId = $node->id;
            }
            if ($node->parent_id !== null) {
                $parentIds[$node->parent_id] = true;
            }
        }

        // MariaDB can stop recursive queries at its configured iteration limit.
        $frontier = array_keys(array_diff_key($nodes, $parentIds));
        $ancestors = [];
        $current = $rootId;
        while ($current !== null && isset($nodes[$current]) && ! isset($ancestors[$current])) {
            $ancestors[$current] = true;
            $current = $nodes[$current]->parent_id;
        }
        if ($current !== null && isset($ancestors[$current])) {
            $frontier = array_values(array_unique([...$frontier, ...array_keys($ancestors)]));
        }
        while ($frontier !== []) {
            $next = [];
            foreach (array_chunk($frontier, 500) as $batch) {
                $children = DB::table('navigation_nodes')->where('workspace_id', $parent->workspace_id)
                    ->whereIn('parent_id', $batch)->get(['id', 'parent_id', 'navigable_type', 'navigable_id']);
                foreach ($children as $child) {
                    if (! isset($nodes[$child->id])) {
                        $nodes[$child->id] = $child;
                        $next[] = $child->id;
                    }
                }
            }
            $frontier = $next;
        }

        return $nodes;
    }
}
