<?php

namespace App\Http\Middleware;

use App\Models\Workspace;
use App\Services\LocalizationContext;
use App\Services\SidebarData;
use Illuminate\Http\Request;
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
        $workspace = $request->route('workspace');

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
                'user' => $request->user()?->only([
                    'id', 'name', 'first_name', 'last_name', 'email', 'avatar_path', 'color_scheme',
                    'locale', 'regional_format', 'is_admin', 'task_archive_days', 'email_verified_at',
                ]),
            ],
            ...app(SidebarData::class)->props($request, $workspace instanceof Workspace ? $workspace : null),
        ];
    }
}
