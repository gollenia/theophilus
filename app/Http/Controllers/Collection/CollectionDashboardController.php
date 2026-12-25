<?php

namespace App\Http\Controllers\Collection;

use App\Actions\ValidateDashboardWidgets;
use App\Actions\WorkspaceDashboardData;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateDashboardLayoutRequest;
use App\Http\Requests\UpdateWorkspaceDashboardRequest;
use App\Models\Collection;
use App\Models\Workspace;
use App\Services\EditVersion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CollectionDashboardController extends Controller
{
    public function show(Request $request, Workspace $workspace, Collection $collection, WorkspaceDashboardData $data): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        $view = $collection->views()->where('presentation_type', 'dashboard')->whereNull('archived_at')->firstOrFail();
        $preview = $request->integer('dashboard_preview');
        if ($preview > 0) {
            return response()->json(['dashboardTables' => $data->tables($workspace, [], $preview)]);
        }

        $widgets = $view->settings['widgets'] ?? [];

        return response()->json([
            ...$data->props($workspace),
            'dashboard' => $widgets,
            'dashboardVersion' => EditVersion::of($widgets),
            'dashboardFullWidth' => $view->settings['full_width'] ?? true,
            'dashboardTables' => $data->tables($workspace, $widgets),
        ]);
    }

    public function update(UpdateWorkspaceDashboardRequest $request, Workspace $workspace, Collection $collection, ValidateDashboardWidgets $validate): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        $widgets = $request->validated('widgets');
        $validate->handle($workspace, $widgets);

        return $this->save($collection, ['widgets' => $widgets], $request);
    }

    public function layout(UpdateDashboardLayoutRequest $request, Workspace $workspace, Collection $collection): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);

        return $this->save($collection, ['full_width' => $request->boolean('full_width')]);
    }

    /** @param array<string, mixed> $changes */
    private function save(Collection $collection, array $changes, ?UpdateWorkspaceDashboardRequest $request = null): JsonResponse
    {
        DB::transaction(function () use ($collection, $changes, $request): void {
            $view = $collection->views()->where('presentation_type', 'dashboard')->whereNull('archived_at')->lockForUpdate()->firstOrFail();
            $request?->checkDashboardVersion($view->settings['widgets'] ?? []);
            $view->update(['settings' => [...($view->settings ?? []), ...$changes]]);
        });

        return response()->json(isset($changes['widgets']) ? $changes + ['version' => EditVersion::of($changes['widgets'])] : $changes);
    }
}
