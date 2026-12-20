<?php

namespace App\Http\Controllers\Workspace;

use App\Actions\PersonalDashboardData;
use App\Actions\ValidateDashboardWidgets;
use App\Http\Controllers\Controller;
use App\Http\Requests\DestroyWorkspaceRequest;
use App\Http\Requests\StoreWorkspaceRequest;
use App\Http\Requests\UpdateWorkspaceDashboardRequest;
use App\Http\Requests\UpdateWorkspaceRequest;
use App\Jobs\GenerateArticleEmbeddings;
use App\Models\Article;
use App\Models\Property;
use App\Models\User;
use App\Models\Workspace;
use App\Services\CollectionChartData;
use App\Services\FormulaService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceController extends Controller
{
    public function index(PersonalDashboardData $dashboardData): Response
    {
        $user = request()->user();
        abort_unless($user instanceof User, 403);
        $recentArticles = Article::query()
            ->where('is_template', false)
            ->where(function (Builder $query) use ($user): void {
                $query->whereHas('workspace.members', fn (Builder $members) => $members->whereKey($user->id))
                    ->orWhereHas('shares', fn (Builder $shares) => $shares->where('recipient_user_id', $user->id)->whereNotNull('accepted_at'));
            })
            ->join('article_visits', 'article_visits.article_id', '=', 'articles.id')
            ->where('article_visits.user_id', $user->id)
            ->with('workspace:id,name,slug')
            ->orderByDesc('article_visits.visited_at')->orderByDesc('articles.id')->limit(6)
            ->get(['articles.id', 'articles.workspace_id', 'articles.public_uuid', 'articles.title', 'articles.icon', 'articles.icon_type', 'articles.updated_at', 'article_visits.visited_at'])
            ->map(fn (Article $article): array => [
                ...$article->only(['id', 'public_id', 'title', 'icon', 'icon_type', 'updated_at']),
                'visited_at' => Carbon::parse($article->visited_at)->toISOString(),
                'workspace' => $article->workspace->only(['id', 'name', 'slug']),
            ]);

        $dashboard = $user->dashboard ?? [
            ['id' => '00000000-0000-4000-8000-000000000001', 'type' => 'workspaces', 'x' => 0, 'y' => 0, 'w' => 12, 'h' => 28, 'grid_version' => 2],
            ['id' => '00000000-0000-4000-8000-000000000002', 'type' => 'recent', 'x' => 0, 'y' => 28, 'w' => 12, 'h' => 20, 'grid_version' => 2],
        ];
        $fields = ['id', 'workspace_id', 'public_uuid', 'title', 'icon', 'icon_type', 'cover_image_path', 'cover_focus_x', 'cover_focus_y', 'updated_at', 'created_at'];

        return Inertia::render('workspaces/index', [
            'workspaces' => $this->workspaces(),
            'recentArticles' => $recentArticles,
            'dashboard' => $dashboard,
            'dashboardFullWidth' => $user->dashboard_full_width,
            'dashboardArticles' => fn () => $dashboardData->accessibleArticles($user)->with('workspace:id,name,slug')->orderBy('title')->get($fields),
            'newestArticles' => fn () => $dashboardData->accessibleArticles($user)->with('workspace:id,name,slug')->orderByDesc('created_at')->orderByDesc('id')->limit(50)->get($fields),
            'dashboardRecentArticles' => fn () => $dashboardData->accessibleArticles($user)
                ->join('article_visits', 'article_visits.article_id', '=', 'articles.id')
                ->where('article_visits.user_id', $user->id)->with('workspace:id,name,slug')
                ->orderByDesc('article_visits.visited_at')->orderByDesc('articles.id')->limit(50)
                ->get(['articles.id', 'articles.workspace_id', 'articles.public_uuid', 'articles.title', 'articles.icon', 'articles.icon_type', 'articles.updated_at', 'article_visits.visited_at']),
            'dashboardCollections' => fn () => $dashboardData->collections($user)->with(['properties', 'workspace:id,name,slug'])->orderBy('name')->get(['id', 'workspace_id', 'name']),
            'dashboardTables' => fn () => $dashboardData->tables($user, $dashboard, request()->integer('dashboard_preview') ?: null),
        ]);
    }

    public function store(StoreWorkspaceRequest $request): RedirectResponse
    {
        $baseSlug = Str::slug($request->string('name')->toString()) ?: 'workspace';
        $slug = $baseSlug;
        $suffix = 2;

        while (Workspace::query()->where('slug', $slug)->exists()) {
            $slug = "{$baseSlug}-{$suffix}";
            $suffix++;
        }

        $icon = $request->string('icon')->trim()->toString();

        $workspace = Workspace::query()->create([
            'name' => $request->string('name')->toString(),
            'description' => $request->validated('description'),
            'color' => $request->validated('color'),
            'slug' => $slug,
            'icon' => $icon ?: null,
            'icon_type' => $icon ? 'emoji' : null,
        ]);

        $workspace->members()->attach($request->user(), ['role' => 'owner']);

        return redirect()->route('workspaces.show', $workspace);
    }

    public function show(Workspace $workspace, FormulaService $formulaService): Response|RedirectResponse
    {
        abort_unless(request()->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        $articles = $workspace->navigationTree();

        return Inertia::render('workspaces/show', [
            'workspace' => $this->workspaceSummary($workspace),
            'articles' => $articles,
            'workspaces' => $this->workspaces(),
            'dashboard' => $workspace->dashboard ?? [],
            'dashboardFullWidth' => $workspace->dashboard_full_width,
            'dashboardCollections' => $workspace->collections()->with('properties')->orderBy('name')->get(['id', 'name']),
            'dashboardTables' => fn () => $this->dashboardTables($workspace, $formulaService),
            'dashboardArticles' => $workspace->articles()->where('is_template', false)->orderBy('title')->get(['id', 'title', 'icon', 'icon_type', 'cover_image_path', 'cover_focus_x', 'cover_focus_y', 'updated_at']),
            'newestArticles' => $workspace->articles()->where('is_template', false)->orderByDesc('created_at')->orderByDesc('id')->limit(50)->get(['id', 'title', 'icon', 'icon_type', 'updated_at', 'created_at']),
            'recentArticles' => $workspace->articles()->where('is_template', false)
                ->join('article_visits', 'article_visits.article_id', '=', 'articles.id')
                ->where('article_visits.user_id', request()->user()->id)
                ->orderByDesc('article_visits.visited_at')->orderByDesc('articles.id')
                ->limit(50)->get(['articles.id', 'articles.title', 'articles.icon', 'articles.icon_type', 'articles.updated_at', 'article_visits.visited_at'])
                ->each(fn ($article) => $article->visited_at = Carbon::parse($article->visited_at)->toISOString()),
        ]);
    }

    public function updateDashboard(UpdateWorkspaceDashboardRequest $request, Workspace $workspace, ValidateDashboardWidgets $validateWidgets): JsonResponse
    {
        $data = $request->validated();
        $validateWidgets->handle($workspace, $data['widgets']);
        $workspace->forceFill(['dashboard' => $data['widgets']])->save();

        return response()->json(['widgets' => $workspace->dashboard]);
    }

    /** @return array<int, array{properties: \Illuminate\Database\Eloquent\Collection<int, Property>, entries: \Illuminate\Database\Eloquent\Collection<int, Article>}> */
    private function dashboardTables(Workspace $workspace, FormulaService $formulaService): array
    {
        $ids = collect($workspace->dashboard ?? [])->whereIn('type', ['collection_table', 'map', 'metric', 'chart', 'countdown'])->pluck('collection_id')->filter();
        if (request()->integer('dashboard_preview') > 0) {
            $ids->push(request()->integer('dashboard_preview'));
        }
        $ids = $ids->unique();

        $chartData = new CollectionChartData($formulaService);

        return $workspace->collections()->whereIn('id', $ids)->with(['properties.options', 'properties.formula', 'articles.propertyValues.options', 'articles.propertyValues.person:id,name', 'articles.outgoingRelations.targetArticle'])->get()->mapWithKeys(
            fn ($collection): array => [$collection->id => $chartData->forCollection($collection)],
        )->all();
    }

    public function update(UpdateWorkspaceRequest $request, Workspace $workspace): RedirectResponse
    {
        $workspace->update($request->validated());

        return back();
    }

    public function destroy(DestroyWorkspaceRequest $request, Workspace $workspace): RedirectResponse
    {
        $articleIds = $workspace->articles()->withTrashed()->pluck('id');

        DB::transaction(function () use ($workspace): void {
            $workspace->delete();
        });

        $articleIds->each(function (int $articleId): void {
            GenerateArticleEmbeddings::dispatch($articleId)
                ->onConnection('database')
                ->afterCommit();
        });

        return redirect()->route('workspaces.index');
    }

    /** @return Collection<int, array{id: int, name: string, description: string|null, slug: string, icon: string|null, icon_type: string|null, color: string|null, role: string}> */
    private function workspaces(): Collection
    {
        return request()->user()->workspaces()
            ->orderBy('name')
            ->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color'])
            ->map(fn (Workspace $workspace): array => $this->workspaceSummary($workspace));
    }

    /** @return array{id: int, name: string, description: string|null, slug: string, icon: string|null, icon_type: string|null, color: string|null, role: string} */
    private function workspaceSummary(Workspace $workspace): array
    {
        // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
        $role = $workspace->pivot?->role
            ?? request()->user()->workspaces()->whereKey($workspace->id)->value('workspace_user.role');

        return [
            'id' => $workspace->id,
            'name' => $workspace->name,
            'description' => $workspace->description,
            'slug' => $workspace->slug,
            'icon' => $workspace->icon,
            'icon_type' => $workspace->icon_type,
            'color' => $workspace->color,
            'role' => $role,
        ];
    }
}
