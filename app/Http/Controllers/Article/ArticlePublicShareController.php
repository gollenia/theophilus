<?php

namespace App\Http\Controllers\Article;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\ArticlePublicShare;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class ArticlePublicShareController extends Controller
{
    private function authorizeManagement(Request $request, Workspace $workspace, Article $article): void
    {
        abort_unless($article->workspace_id === $workspace->id && ! $article->is_template, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
    }

    public function show(Request $request, Workspace $workspace, Article $article): JsonResponse
    {
        $this->authorizeManagement($request, $workspace, $article);
        $share = ArticlePublicShare::query()->where('article_id', $article->id)->first();

        return response()->json(['share' => $share ? ['url' => route('shared-pages.show', $share->token), 'hasPassword' => $share->password_hash !== null] : null]);
    }

    public function store(Request $request, Workspace $workspace, Article $article): JsonResponse
    {
        $this->authorizeManagement($request, $workspace, $article);
        $data = $request->validate(['password' => ['nullable', 'string', 'min:1', 'max:255']]);
        $share = ArticlePublicShare::query()->firstOrNew(['article_id' => $article->id]);
        if (! $share->exists) {
            $token = Str::random(48);
            $share->token = $token;
            $share->token_hash = hash('sha256', $token);
        }
        $password = $data['password'] ?? null;
        $share->password_hash = is_string($password) && $password !== '' ? Hash::make(hash('sha256', $password)) : null;
        $share->save();

        return response()->json(['share' => ['url' => route('shared-pages.show', $share->token), 'hasPassword' => $share->password_hash !== null]]);
    }

    public function destroy(Request $request, Workspace $workspace, Article $article): JsonResponse
    {
        $this->authorizeManagement($request, $workspace, $article);
        ArticlePublicShare::query()->where('article_id', $article->id)->delete();

        return response()->json(['message' => 'Freigabe aufgehoben.']);
    }
}
