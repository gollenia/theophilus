<?php

namespace App\Http\Controllers\Dashboard;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateDashboardLayoutRequest;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;

class DashboardLayoutController extends Controller
{
    public function updatePersonal(UpdateDashboardLayoutRequest $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $user->forceFill(['dashboard_full_width' => $request->boolean('full_width')])->save();

        return response()->json(['full_width' => $user->dashboard_full_width]);
    }

    public function updateWorkspace(UpdateDashboardLayoutRequest $request, Workspace $workspace): JsonResponse
    {
        $workspace->forceFill(['dashboard_full_width' => $request->boolean('full_width')])->save();

        return response()->json(['full_width' => $workspace->dashboard_full_width]);
    }
}
