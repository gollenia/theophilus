<?php

namespace App\Http\Controllers\Article;

use App\Http\Controllers\Controller;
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

        // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
        foreach ($article->document?->content ?? [] as $node) {
            if (is_array($node) && ($node['id'] ?? null) === $block) {
                abort_if(in_array($node['type'] ?? null, ['block_embed', 'child_pages', 'project_block'], true), 404);

                return response()->json(['block' => $node, 'title' => $article->title, 'workspace' => $workspace->slug, 'article' => $article->id]);
            }
        }

        abort(404);
    }
}
