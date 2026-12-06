<?php

namespace App\Http\Middleware;

use App\Models\Workspace;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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
            'auth' => [
                'user' => $request->user(),
            ],
            'favorites' => function () use ($request) {
                $workspace = $request->route('workspace');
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
                    ->get(['id', 'title', 'icon', 'icon_type']);
            },
            'templates' => function () use ($request) {
                $workspace = $request->route('workspace');
                if (! $workspace instanceof Workspace || ! $request->user()?->workspaces()->whereKey($workspace->id)->exists()) {
                    return [];
                }

                return $workspace->articles()->where('is_template', true)->orderBy('title')->get(['id', 'title', 'icon', 'icon_type', 'template_parent_id']);
            },
        ];
    }
}
