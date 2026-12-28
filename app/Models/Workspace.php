<?php

namespace App\Models;

use Database\Factories\WorkspaceFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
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
            ->with('navigable')
            ->orderBy('position')
            ->get();

        return collect($this->buildNavigationTree($nodes, null));
    }

    /**
     * @param  EloquentCollection<int, NavigationNode>  $nodes
     * @return list<array{id: int, type: string, resource_id: int, title: string, icon: ?string, icon_type: ?string, icon_color: ?string, default_template_id: ?int, children: list<array<string, mixed>>}>
     */
    private function buildNavigationTree(EloquentCollection $nodes, ?int $parentId): array
    {
        return array_values($nodes->where('parent_id', $parentId)->map(function (NavigationNode $node) use ($nodes): array {
            /** @var Article|Collection $navigable */
            $navigable = $node->navigable;

            return [
                'id' => $node->id,
                'type' => $navigable instanceof Article ? 'article' : 'collection',
                'resource_id' => $navigable->id,
                'public_id' => $navigable instanceof Article ? $navigable->public_id : null,
                'title' => $navigable instanceof Article ? $navigable->title : $navigable->name,
                'icon' => $navigable->icon,
                'icon_type' => $navigable->icon_type,
                'icon_color' => $navigable->icon_color,
                'default_template_id' => $navigable instanceof Collection ? $navigable->default_template_id : null,
                'children' => $this->buildNavigationTree($nodes, $node->id),
            ];
        })->all());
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
