<?php

namespace App\Http\Controllers\Article;

use App\Actions\BuildArticlePropertyInspector;
use App\Actions\NormalizeDocumentText;
use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\User;
use App\Policies\ArticlePolicy;
use App\Services\ArticlePublicId;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Response;

class PublicArticleController extends Controller
{
    private function article(string $publicId): Article
    {
        $uuid = ArticlePublicId::decode($publicId);
        abort_if($uuid === null, 404);
        $article = Article::query()->where('public_uuid', $uuid)->firstOrFail();
        Gate::authorize('view', $article);

        return $article;
    }

    public function lastVisited(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $data = $request->validate(['exclude' => ['sometimes', 'integer', 'min:1']]);

        $query = ArticlePolicy::viewableBy($user)
            ->join('article_visits', 'article_visits.article_id', '=', 'articles.id')
            ->where('article_visits.user_id', $user->id)
            ->where('articles.is_template', false)
            ->whereNotNull('articles.public_uuid');

        if (isset($data['exclude'])) {
            $query->where('articles.id', '!=', $data['exclude']);
        }

        $article = $query->orderByDesc('article_visits.visited_at')->orderByDesc('article_visits.id')
            ->first(['articles.public_uuid']);

        return response()->json(['public_id' => $article?->public_id])->header('Cache-Control', 'private, no-store');
    }

    public function show(string $publicId, ArticleController $controller, BuildArticlePropertyInspector $inspector, NormalizeDocumentText $normalizeText): Response
    {
        $article = $this->article($publicId);

        request()->attributes->set('article_workspace', $article->workspace);

        return $controller->show($article->workspace, $article, $inspector, $normalizeText);
    }

    public function printView(string $publicId, ArticleController $controller, BuildArticlePropertyInspector $inspector, NormalizeDocumentText $normalizeText): Response
    {
        $article = $this->article($publicId);

        return $controller->printView($article->workspace, $article, $inspector, $normalizeText);
    }

    public function block(string $publicId, string $block, ArticleBlockController $controller): JsonResponse
    {
        $article = $this->article($publicId);

        return $controller->show($article->workspace, $article, $block);
    }
}
