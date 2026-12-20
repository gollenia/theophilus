<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Workspace;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AboutController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $workspaces = $request->user()->workspaces()->orderBy('name')
            ->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color'])
            ->map(fn (Workspace $workspace): array => [
                ...$workspace->only(['id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color']),
                'role' => $workspace->getRelationValue('pivot')->role,
            ]);

        return Inertia::render('profile/about', [
            'appVersion' => config('app.version') ?: null,
            'workspaces' => $workspaces,
        ]);
    }
}
