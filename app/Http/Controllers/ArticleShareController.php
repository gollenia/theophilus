<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Models\ArticleShare;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ArticleShareController extends Controller
{
    private function authorizeManagement(Request $request, Workspace $workspace, Article $article): void
    {
        abort_unless($article->workspace_id === $workspace->id && ! $article->is_template, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
    }

    public function index(Request $request, Workspace $workspace, Article $article): JsonResponse
    {
        $this->authorizeManagement($request, $workspace, $article);

        return response()->json([
            'users' => User::query()->where('is_active', true)->whereKeyNot($request->user()->id)->orderBy('name')->get(['id', 'name', 'email']),
            'shares' => $article->shares()->whereNotNull('recipient_user_id')->with('recipient:id,name,email')->get()->map(fn (ArticleShare $share) => [
                'id' => $share->id, 'permission' => $share->permission, 'recipient' => $share->recipient,
            ]),
        ]);
    }

    public function store(Request $request, Workspace $workspace, Article $article): JsonResponse
    {
        $this->authorizeManagement($request, $workspace, $article);
        $data = $request->validate([
            'user_id' => ['required', 'integer', Rule::exists('users', 'id')->where('is_active', true), Rule::notIn([$request->user()->id])],
            'permission' => ['required', Rule::in(['view', 'edit'])],
        ]);
        $recipient = User::query()->whereKey($data['user_id'])->firstOrFail();

        DB::transaction(function () use ($article, $recipient, $request, $data): void {
            Article::query()->whereKey($article->id)->lockForUpdate()->firstOrFail();
            $share = $article->shares()->where(fn ($query) => $query->where('recipient_user_id', $recipient->id)->orWhere('recipient_email', $recipient->email))->first() ?? new ArticleShare;
            $share->forceFill([
                'article_id' => $article->id, 'invited_by' => $request->user()->id,
                'recipient_user_id' => $recipient->id, 'recipient_email' => $recipient->email,
                'permission' => $data['permission'], 'token_hash' => hash('sha256', Str::random(64)),
                'accepted_at' => now(), 'expires_at' => null,
            ])->save();
        });

        return response()->json(['message' => 'Dokument geteilt.']);
    }

    public function update(Request $request, Workspace $workspace, Article $article, ArticleShare $articleShare): JsonResponse
    {
        $this->authorizeManagement($request, $workspace, $article);
        abort_unless($articleShare->article_id === $article->id, 404);
        $data = $request->validate(['permission' => ['required', Rule::in(['view', 'edit'])]]);
        $articleShare->update($data);

        return response()->json(['message' => 'Freigabe aktualisiert.']);
    }

    public function destroy(Request $request, Workspace $workspace, Article $article, ArticleShare $articleShare): JsonResponse
    {
        $this->authorizeManagement($request, $workspace, $article);
        abort_unless($articleShare->article_id === $article->id, 404);
        $articleShare->delete();

        return response()->json(['message' => 'Freigabe entfernt.']);
    }
}
