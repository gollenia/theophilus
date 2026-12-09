<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Services\ArticlePublicId;
use App\Services\FormulaService;
use Illuminate\Http\JsonResponse;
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

    public function show(string $publicId, ArticleController $controller, FormulaService $formulaService): Response
    {
        $article = $this->article($publicId);

        return $controller->show($article->workspace, $article, $formulaService);
    }

    public function printView(string $publicId, ArticleController $controller, FormulaService $formulaService): Response
    {
        $article = $this->article($publicId);

        return $controller->printView($article->workspace, $article, $formulaService);
    }

    public function block(string $publicId, string $block, ArticleBlockController $controller): JsonResponse
    {
        $article = $this->article($publicId);

        return $controller->show($article->workspace, $article, $block);
    }
}
