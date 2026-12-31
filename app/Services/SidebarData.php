<?php

namespace App\Services;

use App\Models\GoogleCalendarConnection;
use App\Models\InboxItem;
use App\Models\User;
use App\Models\Workspace;
use App\Services\Catalogs\CatalogRegistry;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;

class SidebarData
{
    /** @return Collection<int, Workspace> */
    public function memberships(): Collection
    {
        $request = request();
        if (! $request->attributes->has('sidebar_memberships')) {
            $request->attributes->set('sidebar_memberships', $request->user()?->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color']) ?? collect());
        }

        return $request->attributes->get('sidebar_memberships');
    }

    public function member(Workspace $workspace): bool
    {
        return $this->memberships()->contains('id', $workspace->id);
    }

    /** @return array<string,mixed> */
    public function summary(Workspace $workspace): array
    {
        $membership = $workspace->relationLoaded('pivot') ? $workspace : $this->memberships()->firstWhere('id', $workspace->id);

        return [
            ...$workspace->only(['id', 'name', 'slug', 'icon', 'icon_type', 'color']),
            'description' => $membership ? $workspace->description : null,
            'role' => $membership?->getRelationValue('pivot')->role,
        ];
    }

    /** @return array<int,array<string,mixed>> */
    public function summaries(): array
    {
        return $this->memberships()->map(fn (Workspace $item) => $this->summary($item))->values()->all();
    }

    public function revision(Workspace $workspace): string
    {
        return Cache::remember('navigation:'.$workspace->id, now()->addDay(), fn () => Str::random(20));
    }

    /** @return array<string,mixed> */
    public function navigation(Workspace $workspace): array
    {
        if (! $this->member($workspace)) {
            return ['articles' => [], 'treeRevision' => null];
        }
        $revision = $this->revision($workspace);

        return ['treeRevision' => $revision, 'articles' => Inertia::once(fn () => $workspace->navigationTree())->as('tree-'.request()->user()->id.'-'.$workspace->id.'-'.$revision)];
    }

    /** @return array<string,\Closure> */
    public function props(Request $request, ?Workspace $workspace): array
    {
        $counts = null;
        $unread = function () use (&$counts, $request) {
            return $counts ??= InboxItem::query()->where('recipient_id', $request->user()->id)->whereNull('read_at')->toBase()->selectRaw('count(*) as total, max(id) as latest')->first();
        };

        return [
            'inboxUnreadCount' => fn () => $request->user() ? (int) $unread()->total : 0,
            'inboxLatestUnreadId' => fn () => $request->user() ? (int) $unread()->latest : 0,
            'googleCalendarConnected' => fn () => $request->user() ? GoogleCalendarConnection::query()->where('user_id', $request->user()->id)->exists() : false,
            'ownedWorkspaces' => fn () => $this->memberships()->filter(fn ($w) => $w->getRelationValue('pivot')->role === 'owner')->map(fn ($w) => $w->only(['id', 'name', 'slug']))->values(),
            'sharedWorkspaces' => fn () => $this->memberships()->filter(fn ($w) => in_array($w->getRelationValue('pivot')->role, ['viewer', 'editor'], true))->map(fn ($w) => $w->only(['id', 'name', 'slug', 'icon', 'icon_type', 'color']))->values(),
            'sharedArticles' => function () use ($request) {
                $user = $request->user();
                if (! $user instanceof User) {
                    return [];
                }

                return $user->receivedArticleShares()->whereNotNull('accepted_at')
                    ->join('articles', 'articles.id', '=', 'article_shares.article_id')
                    ->join('workspaces', 'workspaces.id', '=', 'articles.workspace_id')
                    ->leftJoin('users as inviter', 'inviter.id', '=', 'article_shares.invited_by')
                    ->whereNull('articles.deleted_at')->where('articles.is_template', false)
                    ->orderByDesc('article_shares.updated_at')->orderByDesc('article_shares.id')
                    ->toBase()->get(['articles.id', 'articles.title', 'articles.icon', 'articles.icon_type', 'articles.icon_color',
                        'workspaces.name as workspace_name', 'workspaces.slug', 'inviter.name as inviter',
                        'article_shares.permission', 'article_shares.show_properties'])
                    ->map(fn ($share) => [
                        'id' => $share->id,
                        'title' => $share->title,
                        'icon' => $share->icon,
                        'icon_type' => $share->icon_type,
                        'icon_color' => $share->icon_color,
                        'workspace' => ['name' => $share->workspace_name, 'slug' => $share->slug],
                        'inviter' => $share->inviter,
                        'permission' => $share->permission,
                        'show_properties' => (bool) $share->show_properties,
                    ])->values();
            },
            'favorites' => function () use ($request, $workspace) {
                $workspace ??= $request->attributes->get('article_workspace') ?? $request->route('workspace');
                $user = $request->user();
                if (! $workspace instanceof Workspace || ! $user) {
                    return [];
                }

                $isMember = $this->member($workspace);

                return $workspace->articles()
                    ->whereExists(fn ($query) => $query->select(DB::raw('1'))->from('article_favorites')
                        ->whereColumn('article_favorites.article_id', 'articles.id')->where('article_favorites.user_id', $user->id))
                    ->when(! $isMember, fn (Builder $query) => $query->whereHas('shares', fn (Builder $shares) => $shares
                        ->where('recipient_user_id', $user->id)->whereNotNull('accepted_at')))
                    ->orderBy('title')->orderBy('id')
                    ->get(['id', 'title', 'icon', 'icon_type', 'icon_color']);
            },
            'catalogNavigation' => fn () => $request->user() ? app(CatalogRegistry::class)->navigation($this->memberships()) : [],
            'templates' => function () use ($workspace, $request) {
                $workspace ??= $request->attributes->get('article_workspace') ?? $request->route('workspace');
                if (! $workspace instanceof Workspace || ! $this->member($workspace)) {
                    return [];
                }

                return $workspace->articles()->where('is_template', true)->orderBy('title')->get(['id', 'title', 'icon', 'icon_type', 'icon_color', 'template_parent_id', 'template_collection_id']);
            },
        ];
    }
}
