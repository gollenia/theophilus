<?php

namespace App\Models;

use App\Services\ArticlePublicId;
use Database\Factories\WorkspaceFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Support\Collection as SupportCollection;

/**
 * @property array<int, array<string, mixed>>|null $dashboard
 * @property bool $dashboard_full_width
 */
#[Fillable(['name', 'slug', 'icon', 'icon_type', 'description', 'color'])]
class Workspace extends Model
{
    /** @use HasFactory<WorkspaceFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return ['mcp_read_enabled' => 'boolean', 'mcp_write_enabled' => 'boolean', 'dashboard' => 'array', 'dashboard_full_width' => 'boolean'];
    }

    /** @return HasMany<Article, $this> */
    public function articles(): HasMany
    {
        return $this->hasMany(Article::class);
    }

    /** @return SupportCollection<int, array{id: int, type: string, resource_id: int, title: string, icon: ?string, icon_type: ?string, icon_color: ?string, default_template_id: ?int, children: list<array<string, mixed>>}> */
    public function navigationTree(): SupportCollection
    {
        $nodes = $this->navigationNodes()
            ->leftJoin('articles as a', fn (JoinClause $join) => $join
                ->on('a.id', '=', 'navigation_nodes.navigable_id')
                ->on('a.workspace_id', '=', 'navigation_nodes.workspace_id')
                ->where('navigation_nodes.navigable_type', Article::class)
                ->whereNull('a.deleted_at'))
            ->leftJoin('collections as c', fn (JoinClause $join) => $join
                ->on('c.id', '=', 'navigation_nodes.navigable_id')
                ->on('c.workspace_id', '=', 'navigation_nodes.workspace_id')
                ->where('navigation_nodes.navigable_type', Collection::class))
            ->where(fn ($query) => $query->whereNotNull('a.id')->orWhereNotNull('c.id'))
            ->orderBy('navigation_nodes.position')->orderBy('navigation_nodes.id')
            ->toBase()
            ->select(['navigation_nodes.id', 'navigation_nodes.parent_id', 'navigation_nodes.navigable_id as resource_id',
                'a.id as article_id', 'a.public_uuid', 'c.default_template_id'])
            ->selectRaw('coalesce(a.title, c.name) as title, coalesce(a.icon, c.icon) as icon,
                coalesce(a.icon_type, c.icon_type) as icon_type, coalesce(a.icon_color, c.icon_color) as icon_color')
            ->get();

        return collect($this->buildNavigationTree($nodes->groupBy('parent_id'), null));
    }

    /**
     * @param  SupportCollection<int|string, SupportCollection<int, \stdClass>>  $nodes
     * @return list<array{id: int, type: string, resource_id: int, title: string, icon: ?string, icon_type: ?string, icon_color: ?string, default_template_id: ?int, children: list<array<string, mixed>>}>
     */
    private function buildNavigationTree(SupportCollection $nodes, ?int $parentId): array
    {
        $children = [];
        foreach ($nodes->get($parentId ?? '', []) as $node) {
            $children[] = [
                'id' => $node->id,
                'type' => $node->article_id !== null ? 'article' : 'collection',
                'resource_id' => $node->resource_id,
                'public_id' => $node->public_uuid !== null ? ArticlePublicId::encode($node->public_uuid) : null,
                'title' => $node->title,
                'icon' => $node->icon,
                'icon_type' => $node->icon_type,
                'icon_color' => $node->icon_color,
                'default_template_id' => $node->default_template_id,
                'children' => $this->buildNavigationTree($nodes, $node->id),
            ];
        }

        return $children;
    }

    /** @return HasMany<Collection, $this> */
    public function collections(): HasMany
    {
        return $this->hasMany(Collection::class);
    }

    /** @return HasMany<Comment, $this> */
    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    /** @return HasMany<NavigationNode, $this> */
    public function navigationNodes(): HasMany
    {
        return $this->hasMany(NavigationNode::class);
    }

    /** @return BelongsToMany<User, $this> */
    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'workspace_user')->withPivot('role')->withTimestamps();
    }

    /** @return HasMany<WorkspaceMembership, $this> */
    public function memberships(): HasMany
    {
        return $this->hasMany(WorkspaceMembership::class);
    }

    /** @return HasMany<View, $this> */
    public function views(): HasMany
    {
        return $this->hasMany(View::class);
    }
}
