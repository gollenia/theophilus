<?php

namespace App\Models;

use Database\Factories\WorkspaceFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection as SupportCollection;

#[Fillable(['name', 'slug', 'icon', 'icon_type', 'description'])]
class Workspace extends Model
{
    /** @use HasFactory<WorkspaceFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return ['mcp_read_enabled' => 'boolean', 'mcp_write_enabled' => 'boolean', 'dashboard' => 'array'];
    }

    /** @return HasMany<Article, $this> */
    public function articles(): HasMany
    {
        return $this->hasMany(Article::class);
    }

    /** @return SupportCollection<int, array{id: int, type: 'article'|'collection', resource_id: int, title: string, icon: ?string, icon_type: ?string, children: array}> */
    public function navigationTree(): SupportCollection
    {
        $nodes = $this->navigationNodes()
            ->with('navigable')
            ->orderBy('position')
            ->get();

        $buildTree = function (?int $parentId) use (&$buildTree, $nodes): SupportCollection {
            return $nodes->where('parent_id', $parentId)->map(function (NavigationNode $node) use (&$buildTree): array {
                /** @var Article|Collection $navigable */
                $navigable = $node->navigable;

                return [
                    'id' => $node->id,
                    'type' => $navigable instanceof Article ? 'article' : 'collection',
                    'resource_id' => $navigable->id,
                    'title' => $navigable instanceof Article ? $navigable->title : $navigable->name,
                    'icon' => $navigable->icon,
                    'icon_type' => $navigable->icon_type,
                    'default_template_id' => $navigable instanceof Collection ? $navigable->default_template_id : null,
                    'children' => $buildTree($node->id)->values()->all(),
                ];
            })->values();
        };

        return $buildTree(null);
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
