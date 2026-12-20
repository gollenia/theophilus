<?php

namespace App\Http\Controllers\Collection;

use App\Http\Controllers\Controller;
use App\Models\Collection;
use App\Models\Workspace;
use App\Services\CollectionChartData;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ChartDataController extends Controller
{
    public function index(Request $request, Workspace $workspace): JsonResponse
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists(), 403);

        return response()->json($workspace->collections()->orderBy('name')->get(['id', 'name']));
    }

    public function show(Request $request, Workspace $workspace, Collection $collection, CollectionChartData $chartData): JsonResponse
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        abort_unless($collection->workspace_id === $workspace->id, 404);

        return response()->json($chartData->forCollection($collection));
    }
}
