<?php

namespace App\Http\Controllers;

use App\Actions\DocumentTags;
use App\Models\Article;
use App\Models\Tag;
use App\Models\TagLink;
use App\Models\User;
use App\Policies\ArticlePolicy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class TagLinkController extends Controller
{
    private function member(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $user;
    }

    // One scoped lookup for a page of entries, including read-only collections.
    public function index(Request $request): JsonResponse
    {
        $data = $request->validate(['articles' => ['required', 'array', 'max:500'], 'articles.*' => ['integer'], 'document' => ['boolean']]);
        $user = $this->member($request);
        $articles = ArticlePolicy::viewableBy($user)->whereKey($data['articles'])->get(['id', 'workspace_id']);
        $links = TagLink::query()->whereIn('article_id', $articles->modelKeys())
            ->whereIn('tag_id', Tag::visible($user)->select('id')->where(function ($query) {
                $query->whereNull('tags.workspace_id')->orWhereExists(function ($article) {
                    $article->from('articles')->whereColumn('articles.id', 'tag_links.article_id')
                        ->whereColumn('articles.workspace_id', 'tags.workspace_id');
                });
            }))
            ->when(! $request->boolean('document'), fn ($q) => $q->where('kind', 'article'))
            ->where('kind', '!=', 'label')->get();

        return response()->json($links)->header('Cache-Control', 'private, no-store');
    }

    private function authorizeLink(User $user, Article $article, Tag $tag): void
    {
        Gate::authorize('view', $article);
        if ($tag->user_id !== null) {
            abort_unless($tag->user_id === $user->id, 404);

            return;
        }
        abort_if($tag->workspace_id !== null && $tag->workspace_id !== $article->workspace_id, 404);
        abort_unless($user->workspaces()->whereKey($article->workspace_id)->wherePivotIn('role', ['editor', 'owner'])->exists(), 403);
    }

    public function store(Request $request, Article $article, DocumentTags $anchors): JsonResponse
    {
        $data = $request->validate([
            'tag_id' => ['required', 'integer'], 'kind' => ['required', 'in:article,block,text'],
            'block_id' => ['required_unless:kind,article', 'string', 'max:255'],
            'position' => ['required_if:kind,text', 'integer', 'min:0'],
            'excerpt' => ['required_if:kind,text', 'string', 'max:10000'],
            'reattach' => ['sometimes', 'integer', 'prohibited_unless:kind,text'],
        ]);
        $tag = Tag::query()->findOrFail((int) $data['tag_id']);
        $this->authorizeLink($this->member($request), $article, $tag);

        return DB::transaction(function () use ($data, $article, $tag, $anchors) {
            Article::query()->whereKey($article->id)->lockForUpdate()->firstOrFail();
            $key = ['tag_id' => $tag->id, 'article_id' => $article->id, 'kind' => $data['kind'], 'block_id' => '', 'position' => 0, 'orphan' => false];
            $values = [];
            if ($data['kind'] !== 'article') {
                $doc = $article->document()->lockForUpdate()->first();
                $id = $data['block_id'];
                $text = $anchors->blocks($doc->content ?? [])[$id] ?? null;
                abort_if($text === null, 409, 'Bitte den Block zuerst speichern.');
                $key['block_id'] = $id;
                if ($data['kind'] === 'text') {
                    $offset = (int) $data['position'];
                    abort_if(mb_substr($text, $offset, mb_strlen($data['excerpt'])) !== $data['excerpt'], 409, 'Der Text hat sich geändert. Bitte erneut markieren.');
                    $key['position'] = $offset;
                    $key['excerpt'] = $data['excerpt'];
                    $values = $anchors->anchor($id, $text, $offset, $data['excerpt']);
                } else {
                    $values['excerpt'] = mb_substr($text, 0, 180);
                }
            }
            if (isset($data['reattach'])) {
                TagLink::query()->where('tag_id', $tag->id)->where('article_id', $article->id)
                    ->where('orphan', true)->whereKey($data['reattach'])->firstOrFail()->delete();
            }
            $link = TagLink::query()->firstOrCreate($key, $values);

            return response()->json($link->refresh());
        });
    }

    public function destroy(Request $request, Article $article, TagLink $link): JsonResponse
    {
        abort_unless($link->article_id === $article->id && $link->kind !== 'label', 404);
        $this->authorizeLink($this->member($request), $article, Tag::query()->findOrFail($link->tag_id));
        $link->delete();

        return response()->json(null, 204);
    }
}
