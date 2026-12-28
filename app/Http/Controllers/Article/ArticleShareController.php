<?php

namespace App\Http\Controllers\Article;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\ArticleShare;
use App\Models\InboxItem;
use App\Models\User;
use App\Models\Workspace;
use App\Services\AdoptSharedArticle;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

class ArticleShareController extends Controller
{
    public function leave(Request $request, Article $article): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $user->receivedArticleShares()->where('article_id', $article->id)->whereNotNull('accepted_at')->firstOrFail()->delete();

        return redirect()->route('workspaces.index');
    }

    public function adopt(Request $request, Article $article, AdoptSharedArticle $copier): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $data = $request->validate(['target_workspace_id' => ['required', 'integer']]);
        $target = $user->workspaces()->wherePivot('role', 'owner')->whereKey($data['target_workspace_id'])->firstOrFail();
        try {
            $copy = $copier->copy($article, $target, $user);
        } catch (ModelNotFoundException $exception) {
            throw $exception;
        } catch (HttpException $exception) {
            throw $exception;
        } catch (\Throwable $exception) {
            report($exception);
            throw ValidationException::withMessages(['adopt' => __('library.adopt_failed')]);
        }

        return redirect()->route('articles.show', [$target, $copy]);
    }

    private function authorizeManagement(Request $request, Workspace $workspace, Article $article): void
    {
        abort_unless($article->workspace_id === $workspace->id && ! $article->is_template, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
    }

    public function index(Request $request, Workspace $workspace, Article $article): JsonResponse
    {
        $this->authorizeManagement($request, $workspace, $article);

        return response()->json([
            'isEntry' => $article->collection_id !== null,
            'users' => User::query()->where('is_active', true)->whereKeyNot($request->user()->id)->orderBy('name')->get(['id', 'name', 'email']),
            'shares' => $article->shares()->whereNotNull('recipient_user_id')->with('recipient:id,name,email')->get()->map(fn (ArticleShare $share) => [
                'id' => $share->id, 'showProperties' => $share->show_properties, 'permission' => $share->permission, 'recipient' => $share->recipient,
            ]),
        ]);
    }

    public function store(Request $request, Workspace $workspace, Article $article): JsonResponse
    {
        $this->authorizeManagement($request, $workspace, $article);
        $data = $request->validate([
            'user_id' => ['required', 'integer', Rule::exists('users', 'id')->where('is_active', true), Rule::notIn([$request->user()->id])],
            'show_properties' => ['sometimes', 'boolean'], 'permission' => ['required', Rule::in(['view', 'edit'])],
        ]);
        $recipient = User::query()->whereKey($data['user_id'])->firstOrFail();

        DB::transaction(function () use ($article, $recipient, $request, $data): void {
            Article::query()->whereKey($article->id)->lockForUpdate()->firstOrFail();
            $share = $article->shares()->where(fn ($query) => $query->where('recipient_user_id', $recipient->id)->orWhere('recipient_email', $recipient->email))->first() ?? new ArticleShare;
            $isNewShare = ! $share->exists || $share->recipient_user_id !== $recipient->id || $share->accepted_at === null;
            $share->forceFill([
                'article_id' => $article->id, 'invited_by' => $request->user()->id,
                'recipient_user_id' => $recipient->id, 'recipient_email' => $recipient->email,
                'show_properties' => $data['show_properties'] ?? false, 'permission' => $data['permission'], 'token_hash' => hash('sha256', Str::random(64)),
                'accepted_at' => now(), 'expires_at' => null,
            ])->save();
            if ($isNewShare) {
                InboxItem::query()->create([
                    'recipient_id' => $recipient->id, 'actor_id' => $request->user()->id,
                    'workspace_id' => $article->workspace_id, 'article_id' => $article->id, 'type' => 'article_shared',
                ]);
            }
        });

        return response()->json(['message' => __('library.shared')]);
    }

    public function update(Request $request, Workspace $workspace, Article $article, ArticleShare $articleShare): JsonResponse
    {
        $this->authorizeManagement($request, $workspace, $article);
        abort_unless($articleShare->article_id === $article->id, 404);
        $data = $request->validate(['show_properties' => ['sometimes', 'boolean'], 'permission' => ['required', Rule::in(['view', 'edit'])]]);
        $articleShare->update($data);

        return response()->json(['message' => __('library.updated')]);
    }

    public function destroy(Request $request, Workspace $workspace, Article $article, ArticleShare $articleShare): JsonResponse
    {
        $this->authorizeManagement($request, $workspace, $article);
        abort_unless($articleShare->article_id === $article->id, 404);
        $articleShare->delete();

        return response()->json(['message' => __('library.removed')]);
    }
}
