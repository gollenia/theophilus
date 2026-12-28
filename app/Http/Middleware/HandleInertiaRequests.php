<?php

namespace App\Http\Middleware;

use App\Models\GoogleCalendarConnection;
use App\Models\InboxItem;
use App\Models\User;
use App\Models\Workspace;
use App\Services\Catalogs\CatalogRegistry;
use App\Services\LocalizationContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'localization' => Inertia::always([
                'locale' => app()->getLocale(),
                'regional_format' => app(LocalizationContext::class)->regionalFormat(),
                'languages' => config('localization.languages'),
                'formats' => config('localization.formats'),
            ]),
            'auth' => [
                'user' => $request->user(),
            ],
            'inboxUnreadCount' => fn () => $request->user() ? InboxItem::query()->where('recipient_id', $request->user()->id)->whereNull('read_at')->count() : 0,
            'inboxLatestUnreadId' => fn () => $request->user() ? (int) InboxItem::query()->where('recipient_id', $request->user()->id)->whereNull('read_at')->max('id') : 0,
            'googleCalendarConnected' => fn () => $request->user() ? GoogleCalendarConnection::query()->where('user_id', $request->user()->id)->exists() : false,
            'ownedWorkspaces' => fn () => $request->user()?->workspaces()->wherePivot('role', 'owner')->orderBy('name')->get(['workspaces.id', 'name', 'slug']) ?? [],
            'sharedWorkspaces' => fn () => $request->user()?->workspaces()->wherePivotIn('role', ['viewer', 'editor'])
                ->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'color']) ?? [],
            'sharedArticles' => function () use ($request) {
                $user = $request->user();
                if (! $user instanceof User) {
                    return [];
                }

                return $user->receivedArticleShares()->whereNotNull('accepted_at')
                    ->whereHas('article', fn (Builder $query) => $query->where('is_template', false))
                    ->with(['article:id,workspace_id,title,icon,icon_type,icon_color', 'article.workspace:id,name,slug', 'inviter:id,name'])
                    ->orderByDesc('updated_at')->get()->map(fn ($share) => [
                        'id' => $share->article->id,
                        'title' => $share->article->title,
                        'icon' => $share->article->icon,
                        'icon_type' => $share->article->icon_type,
                        'icon_color' => $share->article->icon_color,
                        'workspace' => $share->article->workspace->only(['name', 'slug']),
                        'inviter' => $share->inviter?->name,
                        'permission' => $share->permission,
                    ])->values();
            },
            'favorites' => function () use ($request) {
                $workspace = $request->route('workspace') ?? $request->attributes->get('article_workspace');
                $user = $request->user();
                if (! $workspace instanceof Workspace || ! $user) {
                    return [];
                }

                $isMember = $user->workspaces()->whereKey($workspace->id)->exists();

                return $workspace->articles()
                    ->whereExists(fn ($query) => $query->select(DB::raw('1'))->from('article_favorites')
                        ->whereColumn('article_favorites.article_id', 'articles.id')->where('article_favorites.user_id', $user->id))
                    ->when(! $isMember, fn (Builder $query) => $query->whereHas('shares', fn (Builder $shares) => $shares
                        ->where('recipient_user_id', $user->id)->whereNotNull('accepted_at')))
                    ->orderBy('title')->orderBy('id')
                    ->get(['id', 'title', 'icon', 'icon_type', 'icon_color']);
            },
            'catalogNavigation' => fn () => $request->user() ? app(CatalogRegistry::class)->navigation($request->user()) : [],
            'templates' => function () use ($request) {
                $workspace = $request->route('workspace') ?? $request->attributes->get('article_workspace');
                if (! $workspace instanceof Workspace || ! $request->user()?->workspaces()->whereKey($workspace->id)->exists()) {
                    return [];
                }

                return $workspace->articles()->where('is_template', true)->orderBy('title')->get(['id', 'title', 'icon', 'icon_type', 'icon_color', 'template_parent_id', 'template_collection_id']);
            },
        ];
    }
}
