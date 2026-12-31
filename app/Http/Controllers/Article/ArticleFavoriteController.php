<?php

namespace App\Http\Controllers\Article;

use App\Events\SidebarChanged;
use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\Workspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class ArticleFavoriteController extends Controller
{
    public function store(Request $request, Workspace $workspace, Article $article): RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);

        DB::table('article_favorites')->insertOrIgnore(['user_id' => $request->user()->id, 'article_id' => $article->id]);

        SidebarChanged::dispatch($request->user()->id);

        return back();
    }

    public function destroy(Request $request, Workspace $workspace, Article $article): RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);

        DB::table('article_favorites')->where('user_id', $request->user()->id)->where('article_id', $article->id)->delete();

        SidebarChanged::dispatch($request->user()->id);

        return back();
    }
}
