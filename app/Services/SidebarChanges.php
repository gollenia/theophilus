<?php

namespace App\Services;

use App\Events\SidebarChanged;
use App\Models\Article;
use App\Models\ArticleShare;
use App\Models\Collection;
use App\Models\InboxItem;
use App\Models\NavigationNode;
use App\Models\Workspace;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SidebarChanges
{
    public static function register(): void
    {
        foreach ([NavigationNode::class, Article::class, Collection::class] as $class) {
            $class::saved(function ($model) {
                if ($model->wasRecentlyCreated && ! $model->wasChanged() && ! ($model instanceof NavigationNode) && ! ($model instanceof Article && $model->is_template)) {
                    return;
                }
                if (! $model->wasRecentlyCreated && ! $model->wasChanged(['workspace_id', 'parent_id', 'position', 'title', 'name', 'icon', 'icon_type', 'icon_color', 'default_template_id', 'deleted_at', 'is_template', 'template_collection_id', 'template_parent_id', 'collection_id'])) {
                    return;
                }
                self::changed($model->workspace_id);
                if ($model->wasChanged('workspace_id') && $model->getRawOriginal('workspace_id')) {
                    self::changed($model->getRawOriginal('workspace_id'));
                }
            });
            $class::deleted(fn ($model) => self::changed($model->workspace_id));
        }
        Workspace::updated(fn (Workspace $workspace) => SidebarChanged::dispatch(workspaceId: $workspace->id));
        Workspace::deleting(function (Workspace $workspace) {
            foreach ($workspace->memberships()->pluck('user_id') as $id) {
                SidebarChanged::dispatch($id);
            }
        });
        ArticleShare::saved(fn (ArticleShare $share) => $share->recipient_user_id && SidebarChanged::dispatch($share->recipient_user_id));
        ArticleShare::deleted(fn (ArticleShare $share) => $share->recipient_user_id && SidebarChanged::dispatch($share->recipient_user_id));
        InboxItem::updated(fn (InboxItem $item) => SidebarChanged::dispatch($item->recipient_id));
        InboxItem::deleted(fn (InboxItem $item) => SidebarChanged::dispatch($item->recipient_id));
    }

    private static function changed(int $workspaceId): void
    {
        DB::afterCommit(function () use ($workspaceId) {
            Cache::put('navigation:'.$workspaceId, Str::random(20), now()->addDay());
            // A move or a deep copy can touch hundreds of nodes in one request.
            \Illuminate\Support\defer(fn () => SidebarChanged::dispatch(workspaceId: $workspaceId), 'sidebar:'.$workspaceId);
        });
    }
}
