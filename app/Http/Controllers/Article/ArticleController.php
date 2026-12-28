<?php

namespace App\Http\Controllers\Article;

use App\Actions\BuildArticlePropertyInspector;
use App\Actions\DocumentTags;
use App\Actions\NormalizeDocumentText;
use App\Actions\SaveArticleDocument;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreArticleRequest;
use App\Http\Requests\UpdateArticleRequest;
use App\Models\Article;
use App\Models\ArticleDocument;
use App\Models\OAuthUser;
use App\Models\User;
use App\Models\Workspace;
use App\Services\CopyTemplateDocument;
use App\Services\DuplicateTreeItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;

class ArticleController extends Controller
{
    public function printView(Workspace $workspace, Article $article, BuildArticlePropertyInspector $inspector, NormalizeDocumentText $normalizeText): Response
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);
        $user = request()->user();
        abort_unless($user instanceof User || $user instanceof OAuthUser, 403);

        return Inertia::render('articles/print', [
            'workspace' => $this->workspaceSummary($workspace),
            'article' => $article->only(['id', 'title']),
            'propertyInspector' => $inspector->handle($workspace, $article, $user),
            'childArticles' => fn () => $this->childArticles($workspace, $article),
            // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
            'content' => app(DocumentTags::class)->resolveNames($normalizeText->handle($article->document?->content ?? []), $article->workspace_id),
            // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
            'fontFamily' => $article->document?->font_family ?? 'normal',
        ]);
    }

    public function show(Workspace $workspace, Article $article, BuildArticlePropertyInspector $inspector, NormalizeDocumentText $normalizeText): Response
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);
        $user = request()->user();
        abort_unless($user instanceof User || $user instanceof OAuthUser, 403);

        if (! $article->is_template) {
            DB::table('article_visits')->upsert(
                [['user_id' => request()->user()->id, 'article_id' => $article->id, 'visited_at' => now()]],
                ['user_id', 'article_id'],
                ['visited_at'],
            );
        }

        $propertyInspector = $inspector->handle($workspace, $article, $user);

        $articleDocument = $article->document;
        $document = $articleDocument?->toArray();
        if ($articleDocument !== null) {
            $document['content'] = $normalizeText->handle($articleDocument->content ?? []);
        }

        $publicId = $article->public_id;
        if ($publicId !== null && request()->header('X-Inertia')) {
            Inertia::resolveUrlUsing(fn (Request $request): string => route('public-articles.show', $publicId, false).($request->getQueryString() ? '?'.$request->getQueryString() : ''));
            Inertia::preserveFragment();
        }

        $response = Inertia::render('articles/show', [
            'workspace' => $this->workspaceSummary($workspace),
            'article' => $article,
            'templateBinding' => function () use ($article, $workspace, $user) {
                if (! $article->is_template || ! $user->workspaces()->whereKey($workspace->id)->exists()) {
                    return null;
                }
                $collections = $workspace->collections()->whereNull('archived_at')->orderBy('name')->get(['id', 'name']);
                $bound = $collections->firstWhere('id', $article->template_collection_id);

                return [
                    'collections' => $collections,
                    'properties' => $bound ? $bound->properties()->orderBy('position')->get(['id', 'name', 'type', 'configuration']) : [],
                ];
            },
            'childArticles' => fn () => $this->childArticles($workspace, $article),
            'propertyInspector' => $propertyInspector,
            'document' => $document,
            'canEditDocument' => Gate::allows('update', $article),
            'canEditCoverImage' => Gate::allows('update', $article),
            'articles' => fn () => request()->user()->workspaces()->whereKey($workspace->id)->exists() ? $workspace->navigationTree() : [],
            'workspaces' => request()->user()->workspaces()
                ->orderBy('name')
                ->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color'])
                ->map(fn (Workspace $workspace): array => $this->workspaceSummary($workspace)),
        ]);

        Inertia::resolveUrlUsing(null);

        return $response;
    }

    public function store(StoreArticleRequest $request, Workspace $workspace, CopyTemplateDocument $copier): RedirectResponse
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $parentId = $request->integer('parent_id') ?: null;
        if ($parentId !== null) {
            $parent = $workspace->navigationNodes()->findOrFail($parentId);
            abort_unless($parent->navigable_type === Article::class, 422);
        }

        $template = $request->validated('template_id') ? $workspace->articles()->where('is_template', true)->whereNull('template_collection_id')->whereKey($request->validated('template_id'))->firstOrFail() : null;
        $article = DB::transaction(function () use ($request, $workspace, $parentId, $template, $copier): Article {
            $article = new Article(['title' => $request->string('title')->toString()]);
            $article->created_by = $request->user()->id;
            $article->updated_by = $request->user()->id;
            $workspace->articles()->save($article);
            if ($template) {
                $copier->copy($template, $article);
            } else {
                $article->document()->create(['content' => []]);
            }
            $workspace->navigationNodes()->create([
                'navigable_type' => Article::class,
                'navigable_id' => $article->id,
                'parent_id' => $parentId,
                'position' => $workspace->navigationNodes()->where('parent_id', $parentId)->count(),
            ]);

            return $article;
        });

        return redirect()->route('articles.show', [$workspace, $article]);
    }

    public function updateLayout(Request $request, Workspace $workspace, Article $article): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('update', $article);
        $data = $request->validate([
            'full_width' => ['sometimes', 'required_without:header_layout', 'boolean'],
            'header_layout' => ['sometimes', 'required_without:full_width', 'string', 'in:standard,cover'],
            'cover_original_size' => ['sometimes', 'required', 'boolean'],
            'font_family' => ['sometimes', 'required', 'string', 'in:normal,serif,mono'],
        ]);
        if ($data === []) {
            throw ValidationException::withMessages(['layout' => 'Bitte wähle eine Layouteinstellung.']);
        }

        $document = DB::transaction(function () use ($article, $data): ArticleDocument {
            Article::query()->whereKey($article->getKey())->lockForUpdate()->firstOrFail();
            $document = $article->document()->firstOrCreate([], ['content' => []]);
            $document->update($data);

            return $document;
        });

        return response()->json(['full_width' => $document->full_width, 'header_layout' => $document->header_layout, 'cover_original_size' => $document->cover_original_size ?? false, 'font_family' => $document->font_family ?? 'normal']);
    }

    public function update(UpdateArticleRequest $request, Workspace $workspace, Article $article, SaveArticleDocument $saveDocument): JsonResponse|RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('update', $article);
        $data = $request->validated();
        if (array_key_exists('content', $data)) {
            $user = $request->user();
            abort_unless($user instanceof User || $user instanceof OAuthUser, 403);
            $result = $saveDocument->handle($article, $user, $data);
            if ($result['conflict']) {
                return response()->json(['message' => 'Document was updated elsewhere.', 'document' => $result['document']], 409);
            }
            $document = $result['document'];

            return response()->json(['content_version' => $document->content_version, 'updated_at' => $document->updated_at?->toJSON()]);
        }
        if (array_key_exists('title', $data)) {
            $data['title'] ??= '';
        }
        $article->fill($data);
        $article->updated_by = $request->user()->id;
        $article->save();

        if ($request->expectsJson()) {
            return response()->json($article->only(['id', 'title', 'summary']));
        }

        return back();
    }

    /** @return array<int, array{id: int, title: string, icon: ?string, icon_type: ?string, icon_color: ?string, summary: ?string, has_cover: bool, cover_focus_x: int, cover_focus_y: int, updated_at: ?string}> */
    private function childArticles(Workspace $workspace, Article $article): array
    {
        $parent = $article->navigationNode()->first();
        if ($parent === null) {
            return [];
        }

        $user = request()->user();
        $visibleArticles = Article::query()->where('workspace_id', $workspace->id)->where('is_template', false);
        if (! $user->workspaces()->whereKey($workspace->id)->exists()) {
            $visibleArticles->whereHas('shares', fn ($query) => $query->where('recipient_user_id', $user->id)->whereNotNull('accepted_at'));
        }

        return $parent->children()->where('workspace_id', $workspace->id)
            ->where('navigable_type', Article::class)
            ->whereIn('navigable_id', $visibleArticles->select('id'))
            ->with('navigable')->get()
            ->map(function ($node): array {
                $navigable = $node->navigable;
                abort_unless($navigable instanceof Article, 404);

                return [
                    'id' => $navigable->id,
                    'title' => $navigable->title,
                    'icon' => $navigable->icon,
                    'icon_type' => $navigable->icon_type,
                    'icon_color' => $navigable->icon_color,
                    'summary' => $navigable->summary,
                    'has_cover' => (bool) $navigable->cover_image_path,
                    'cover_focus_x' => $navigable->cover_focus_x,
                    'cover_focus_y' => $navigable->cover_focus_y,
                    'updated_at' => $navigable->updated_at?->toJSON(),
                ];
            })->all();
    }

    public function childPages(Workspace $workspace, Article $article): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id && ! $article->is_template, 404);
        Gate::authorize('view', $article);

        return response()->json(['children' => $this->childArticles($workspace, $article)]);
    }

    public function duplicate(Request $request, Workspace $workspace, Article $article, DuplicateTreeItem $duplicator): RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id && $article->collection_id === null, 404);
        $user = $request->user();
        abort_unless($user instanceof User && $user->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        try {
            $copy = $duplicator->page($article, $user);
        } catch (InvalidArgumentException $exception) {
            throw ValidationException::withMessages(['duplicate' => $exception->getMessage()]);
        } catch (\Throwable $exception) {
            report($exception);
            throw ValidationException::withMessages(['duplicate' => 'Das Element konnte nicht vollständig dupliziert werden.']);
        }

        return redirect()->route('articles.show', [$workspace, $copy]);
    }

    public function destroy(Workspace $workspace, Article $article): RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('delete', $article);
        $isTemplate = (bool) $article->is_template;
        DB::transaction(function () use ($article, $isTemplate): void {
            if ($isTemplate) {
                Article::query()->where('workspace_id', $article->workspace_id)->where('is_template', true)->where('template_parent_id', $article->id)->update(['template_parent_id' => null]);
            }
            $article->delete();
        });

        return redirect()->route($isTemplate ? 'templates.index' : 'workspaces.show', $workspace, 303);
    }

    /** @return array{id: int, name: string, description: string|null, slug: string, icon: string|null, icon_type: string|null, color: string|null, role: string|null} */
    private function workspaceSummary(Workspace $workspace): array
    {
        // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
        $role = $workspace->pivot?->role
            ?? request()->user()->workspaces()->whereKey($workspace->id)->value('workspace_user.role');

        return [
            'id' => $workspace->id,
            'name' => $workspace->name,
            'description' => $role ? $workspace->description : null,
            'slug' => $workspace->slug,
            'icon' => $workspace->icon,
            'icon_type' => $workspace->icon_type,
            'color' => $workspace->color,
            'role' => $role,
        ];
    }
}
