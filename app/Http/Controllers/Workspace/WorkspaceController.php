<?php

namespace App\Http\Controllers\Workspace;

use App\Actions\ValidateDashboardWidgets;
use App\Actions\WorkspaceDashboardData;
use App\Http\Controllers\Controller;
use App\Http\Requests\DestroyWorkspaceRequest;
use App\Http\Requests\StoreWorkspaceRequest;
use App\Http\Requests\UpdateWorkspaceDashboardRequest;
use App\Http\Requests\UpdateWorkspaceRequest;
use App\Jobs\GenerateArticleEmbeddings;
use App\Models\User;
use App\Models\Workspace;
use App\Services\EditVersion;
use App\Services\SidebarData;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceController extends Controller
{
    public function index(WorkspaceDashboardData $dashboardData): Response|JsonResponse
    {
        $user = request()->user();
        abort_unless($user instanceof User, 403);
        if ($options = $dashboardData->options($user)) {
            return $options;
        }

        $dashboard = $user->dashboard ?? [
            ['id' => '00000000-0000-4000-8000-000000000001', 'type' => 'workspaces', 'x' => 0, 'y' => 0, 'w' => 12, 'h' => 28, 'grid_version' => 2],
            ['id' => '00000000-0000-4000-8000-000000000002', 'type' => 'recent', 'x' => 0, 'y' => 28, 'w' => 12, 'h' => 20, 'grid_version' => 2],
        ];

        return Inertia::render('workspaces/index', [
            'workspaces' => fn () => app(SidebarData::class)->summaries(),
            'dashboard' => $dashboard,
            'dashboardVersion' => EditVersion::of($user->dashboard ?? []),
            'dashboardFullWidth' => $user->dashboard_full_width,
            ...$dashboardData->lazyProps($user, $dashboard),
        ]);
    }

    public function store(StoreWorkspaceRequest $request): RedirectResponse
    {
        $baseSlug = Str::slug($request->string('name')->toString()) ?: 'workspace';
        $slug = $baseSlug;
        $suffix = 2;

        while (Workspace::query()->where('slug', $slug)->exists()) {
            $slug = "{$baseSlug}-{$suffix}";
            $suffix++;
        }

        $icon = $request->string('icon')->trim()->toString();

        $workspace = Workspace::query()->create([
            'name' => $request->string('name')->toString(),
            'description' => $request->validated('description'),
            'color' => $request->validated('color'),
            'slug' => $slug,
            'icon' => $icon ?: null,
            'icon_type' => $icon ? 'emoji' : null,
        ]);

        $workspace->members()->attach($request->user(), ['role' => 'owner']);

        return redirect()->route('workspaces.show', $workspace);
    }

    public function show(Workspace $workspace, WorkspaceDashboardData $dashboardData): Response|JsonResponse
    {
        abort_unless(app(SidebarData::class)->member($workspace), 403);
        if ($options = $dashboardData->options($workspace)) {
            return $options;
        }

        return Inertia::render('workspaces/show', [
            'workspace' => fn () => app(SidebarData::class)->summary($workspace),
            ...app(SidebarData::class)->navigation($workspace),
            'workspaces' => fn () => app(SidebarData::class)->summaries(),
            'dashboard' => $workspace->dashboard ?? [],
            'dashboardVersion' => EditVersion::of($workspace->dashboard ?? []),
            'dashboardFullWidth' => $workspace->dashboard_full_width,
            ...$dashboardData->lazyProps($workspace, $workspace->dashboard ?? []),
        ]);
    }

    public function updateDashboard(UpdateWorkspaceDashboardRequest $request, Workspace $workspace, ValidateDashboardWidgets $validateWidgets): JsonResponse
    {
        $data = $request->validated();
        $validateWidgets->handle($workspace, $data['widgets']);
        DB::transaction(function () use ($workspace, $request, $data) {
            $locked = Workspace::whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            $request->checkDashboardVersion($locked->dashboard ?? []);
            $locked->forceFill(['dashboard' => $data['widgets']])->save();
        });

        return response()->json(['widgets' => $data['widgets'], 'version' => EditVersion::of($data['widgets'])]);
    }

    public function update(UpdateWorkspaceRequest $request, Workspace $workspace): RedirectResponse
    {
        $workspace->update($request->validated());

        return back();
    }

    public function destroy(DestroyWorkspaceRequest $request, Workspace $workspace): RedirectResponse
    {
        $articleIds = $workspace->articles()->withTrashed()->pluck('id');

        DB::transaction(function () use ($workspace): void {
            $workspace->delete();
        });

        $articleIds->each(function (int $articleId): void {
            GenerateArticleEmbeddings::dispatch($articleId)
                ->onConnection('database')
                ->afterCommit();
        });

        return redirect()->route('workspaces.index');
    }
}
