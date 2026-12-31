<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Services\SidebarData;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AboutController extends Controller
{
    public function __invoke(Request $request): Response
    {
        return Inertia::render('profile/about', [
            'appVersion' => config('app.version') ?: null,
            'workspaces' => fn () => app(SidebarData::class)->summaries(),
        ]);
    }
}
