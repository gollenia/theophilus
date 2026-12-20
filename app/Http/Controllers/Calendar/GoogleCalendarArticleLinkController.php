<?php

namespace App\Http\Controllers\Calendar;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\GoogleCalendarConnection;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class GoogleCalendarArticleLinkController extends Controller
{
    public function search(Request $request): JsonResponse
    {
        $user = $this->connectedUser($request);
        $data = $request->validate(['q' => ['required', 'string', 'min:2', 'max:100']]);
        $articles = $this->visibleArticles($user)
            ->whereLike('title', '%'.addcslashes($data['q'], '%_\\').'%')
            ->orderBy('title')->limit(30)->get();

        return response()->json(['articles' => $this->formatArticles($articles)]);
    }

    public function index(Request $request): JsonResponse
    {
        $user = $this->connectedUser($request);
        $data = $this->validateEvent($request);
        $ids = DB::table('google_calendar_article_links')->where('user_id', $user->id)
            ->where('calendar_hash', hash('sha256', $data['calendar_id']))
            ->where('event_hash', hash('sha256', $data['event_id']))->pluck('article_id');
        $articles = $this->visibleArticles($user)->whereIn('id', $ids)->orderBy('title')->get();

        return response()->json(['articles' => $this->formatArticles($articles)]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $this->connectedUser($request);
        $data = $this->validateEvent($request, true);
        $article = Article::query()->where('is_template', false)->findOrFail($data['article_id']);
        Gate::forUser($user)->authorize('view', $article);
        DB::table('google_calendar_article_links')->insertOrIgnore([
            'user_id' => $user->id,
            'calendar_hash' => hash('sha256', $data['calendar_id']),
            'event_hash' => hash('sha256', $data['event_id']),
            'article_id' => $article->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['ok' => true]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $user = $this->connectedUser($request);
        $data = $this->validateEvent($request, true);
        DB::table('google_calendar_article_links')->where('user_id', $user->id)
            ->where('calendar_hash', hash('sha256', $data['calendar_id']))
            ->where('event_hash', hash('sha256', $data['event_id']))
            ->where('article_id', $data['article_id'])->delete();

        return response()->json(['ok' => true]);
    }

    private function connectedUser(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User && GoogleCalendarConnection::query()->where('user_id', $user->id)->exists(), 403);

        return $user;
    }

    /** @return ($withArticle is true ? array{calendar_id: string, event_id: string, article_id: int} : array{calendar_id: string, event_id: string}) */
    private function validateEvent(Request $request, bool $withArticle = false): array
    {
        return $request->validate([
            'calendar_id' => ['required', 'string', 'max:1024'],
            'event_id' => ['required', 'string', 'max:1024'],
            ...($withArticle ? ['article_id' => ['required', 'integer', 'min:1']] : []),
        ]);
    }

    /** @return Builder<Article> */
    private function visibleArticles(User $user): Builder
    {
        return Article::query()->where('is_template', false)
            ->where(function (Builder $query) use ($user): void {
                $query->whereIn('workspace_id', $user->workspaces()->select('workspaces.id'))
                    ->orWhereHas('shares', fn (Builder $shares) => $shares->where('recipient_user_id', $user->id)->whereNotNull('accepted_at'));
            })->with(['workspace:id,name,slug', 'collection:id,name']);
    }

    /**
     * @param  Collection<int, Article>  $articles
     * @return array<int, array{id: int, title: string, workspace: array<string, mixed>, collection: string|null}>
     */
    private function formatArticles(Collection $articles): array
    {
        return $articles->map(fn (Article $article): array => [
            'id' => $article->id,
            'title' => $article->title,
            'workspace' => $article->workspace->only(['name', 'slug']),
            'collection' => $article->collection?->name,
        ])->all();
    }
}
