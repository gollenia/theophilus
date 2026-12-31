<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Workspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class McpSettingsController extends Controller
{
    private const PERSONAL = ['mcp_tasks_read', 'mcp_tasks_create', 'mcp_ideas_read', 'mcp_ideas_create'];

    public function index(Request $request): Response
    {
        $workspaces = $request->user()->workspaces()->orderBy('name')
            ->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color', 'mcp_read_enabled', 'mcp_write_enabled'])
            ->map(fn (Workspace $workspace): array => [
                ...$workspace->only(['id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color', 'mcp_read_enabled', 'mcp_write_enabled']),
                'role' => $workspace->getRelationValue('pivot')->getAttribute('role'),
            ]);

        return Inertia::render('profile/mcp', ['workspaces' => $workspaces, 'personal' => $request->user()->only(self::PERSONAL)]);
    }

    public function personal(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'permission' => ['required', 'string', Rule::in(self::PERSONAL)],
            'enabled' => ['required', 'boolean'],
        ]);
        $request->user()->forceFill([$data['permission'] => $data['enabled']])->save();

        return back();
    }

    public function update(Request $request, Workspace $workspace): RedirectResponse
    {
        $data = $request->validate(['mcp_read_enabled' => ['required', 'boolean'], 'mcp_write_enabled' => ['required', 'boolean']]);
        DB::transaction(function () use ($request, $workspace, $data): void {
            $workspace = Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivot('role', 'owner')->exists(), 403);
            $workspace->forceFill($data)->save();
        });

        return back();
    }
}
