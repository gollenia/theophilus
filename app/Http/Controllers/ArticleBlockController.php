<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class ArticleBlockController extends Controller
{
    public function show(Workspace $workspace, Article $article, string $block): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);

        foreach ($article->document?->content ?? [] as $node) {
            if (is_array($node) && ($node['id'] ?? null) === $block) {
                abort_if(($node['type'] ?? null) === 'block_embed', 404);

                return response()->json(['block' => $node, 'title' => $article->title]);
            }
        }

        abort(404);
    }
}
