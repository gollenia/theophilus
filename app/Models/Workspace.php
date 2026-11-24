<?php

namespace App\Models;

use Database\Factories\WorkspaceFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection as SupportCollection;

#[Fillable(['name', 'slug', 'icon', 'icon_type'])]
class Workspace extends Model
{
    /** @use HasFactory<WorkspaceFactory> */
    use HasFactory;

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
                    'children' => $buildTree($node->id)->values()->all(),
                ];
            })->values();
        };

        return $buildTree(null);
    }

    public function collections(): HasMany
    {
        return $this->hasMany(Collection::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    public function navigationNodes(): HasMany
    {
        return $this->hasMany(NavigationNode::class);
    }

    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'workspace_user')->withPivot('role')->withTimestamps();
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(WorkspaceMembership::class);
    }

    public function views(): HasMany
    {
        return $this->hasMany(View::class);
    }
}
