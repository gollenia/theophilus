<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Services\SidebarData;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class SidebarController extends Controller
{
    public function __invoke(Request $request, SidebarData $sidebar): JsonResponse
    {
        $id = $request->integer('workspace');
        $workspace = $sidebar->memberships()->firstWhere('id', $id);
        $article = null;
        if ($request->integer('article')) {
            $article = Article::query()->where('workspace_id', $id)->findOrFail($request->integer('article'), ['id', 'workspace_id']);
            Gate::authorize('view', $article);
        }
        // A direct article share does not confer workspace access.
        abort_if($id && ! $workspace && ! $article, 403);
        $props = $sidebar->props($request, $workspace ?? $article?->workspace()->first(['id']));
        $data = ['workspaces' => $sidebar->summaries()];
        foreach ($props as $key => $resolve) {
            if ($key !== 'googleCalendarConnected') {
                $data[$key] = $resolve();
            }
        }
        if ($id) {
            $data['treeRevision'] = $workspace ? $sidebar->revision($workspace) : null;
            if (! $workspace || $data['treeRevision'] !== $request->query('revision')) {
                $data['articles'] = $workspace?->navigationTree() ?? [];
            }
        }
        if ($article) {
            $data['canEditDocument'] = $data['canEditCoverImage'] = Gate::allows('update', $article);
        }

        $response = response()->json(['userId' => $request->user()->id, 'props' => $data]);
        $response->header('Cache-Control', 'private, no-store');
        $content = $response->getContent();
        if ($content !== false) {
            $response->setEtag(hash('sha256', $content));
            $response->isNotModified($request);
        }

        return $response;
    }
}
