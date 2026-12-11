<?php

namespace App\Http\Controllers;

use App\Http\Requests\DestroyWorkspaceRequest;
use App\Http\Requests\StoreWorkspaceRequest;
use App\Http\Requests\UpdateWorkspaceRequest;
use App\Jobs\GenerateArticleEmbeddings;
use App\Models\Article;
use App\Models\Property;
use App\Models\Workspace;
use App\Services\CollectionChartData;
use App\Services\FormulaService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceController extends Controller
{
    public function index(): Response
    {
        $user = request()->user();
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

        return Inertia::render('workspaces/index', ['workspaces' => $this->workspaces(), 'recentArticles' => $recentArticles]);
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

    public function updateDashboard(Request $request, Workspace $workspace): JsonResponse
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate([
            'widgets' => ['present', 'array', 'max:50'],
            'widgets.*' => ['required', 'array:id,type,x,y,w,h,text,article_id,title,collection_id,property_ids,icon,icon_type,color,grid_version,chart'],
            'widgets.*.id' => ['required', 'uuid', 'distinct'],
            'widgets.*.type' => ['required', Rule::in(['text', 'article', 'newest', 'recent', 'collection_table', 'chart', 'divider', 'heading', 'spacer'])],
            'widgets.*.x' => ['required', 'integer', 'min:0', 'max:11'],
            'widgets.*.y' => ['required', 'integer', 'min:0', 'max:5200'],
            'widgets.*.w' => ['required', 'integer', 'min:1', 'max:12'],
            'widgets.*.h' => ['required', 'integer', 'min:1', 'max:104'],
            'widgets.*.grid_version' => ['sometimes', 'integer', Rule::in([2])],
            'widgets.*.text' => ['nullable', 'string', 'max:5000'],
            'widgets.*.title' => ['nullable', 'string', 'max:255'],
            'widgets.*.icon' => ['nullable', 'string', 'max:255'],
            'widgets.*.icon_type' => ['nullable', Rule::in(['emoji', 'lucide'])],
            'widgets.*.color' => ['nullable', Rule::in(['default', 'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose'])],
            'widgets.*.article_id' => ['nullable', 'integer', Rule::exists('articles', 'id')->where('workspace_id', $workspace->id)->whereNull('deleted_at')->where('is_template', false)],
            'widgets.*.collection_id' => ['nullable', 'integer', Rule::exists('collections', 'id')->where('workspace_id', $workspace->id)],
            'widgets.*.property_ids' => ['nullable', 'array', 'max:50'],
            'widgets.*.property_ids.*' => ['integer'],
            'widgets.*.chart' => ['nullable', 'array:chart_type,orientation,category,series,sort,limit,show_legend,show_grid,filters,gauge_max'],
            'widgets.*.chart.chart_type' => ['required_with:widgets.*.chart', Rule::in(['bar', 'line', 'area', 'pie', 'gauge'])],
            'widgets.*.chart.gauge_max' => ['sometimes', 'required', 'numeric', 'gt:0', 'max:1000000000'],
            'widgets.*.chart.orientation' => ['required_with:widgets.*.chart', Rule::in(['horizontal', 'vertical'])],
            'widgets.*.chart.category' => ['required_with:widgets.*.chart', 'array:property_id,date_interval'],
            'widgets.*.chart.category.property_id' => ['nullable', 'integer'],
            'widgets.*.chart.category.date_interval' => ['nullable', Rule::in(['day', 'month', 'year'])],
            'widgets.*.chart.series' => ['required_with:widgets.*.chart', 'array', 'min:1', 'max:5'],
            'widgets.*.chart.series.*' => ['array:property_id,aggregation,label,filters'],
            'widgets.*.chart.series.*.property_id' => ['nullable', 'integer'],
            'widgets.*.chart.series.*.aggregation' => ['required', Rule::in(['count', 'sum', 'avg', 'min', 'max'])],
            'widgets.*.chart.series.*.label' => ['nullable', 'string', 'max:100'],
            'widgets.*.chart.series.*.filters' => ['sometimes', 'array', 'max:20'],
            'widgets.*.chart.series.*.filters.*' => ['required', 'array:id,field,operator,value'],
            'widgets.*.chart.series.*.filters.*.id' => ['sometimes', 'string', 'max:100'],
            'widgets.*.chart.series.*.filters.*.field' => ['required', 'integer'],
            'widgets.*.chart.series.*.filters.*.operator' => ['required', Rule::in(['=', '!=', 'contains', '>', '>=', '<', '<='])],
            'widgets.*.chart.series.*.filters.*.value' => ['required', 'string', 'max:255'],
            'widgets.*.chart.sort' => ['required_with:widgets.*.chart', 'array:by,direction'],
            'widgets.*.chart.sort.by' => ['required_with:widgets.*.chart', Rule::in(['category', 'value'])],
            'widgets.*.chart.sort.direction' => ['required_with:widgets.*.chart', Rule::in(['asc', 'desc'])],
            'widgets.*.chart.limit' => ['nullable', 'integer', 'min:1', 'max:100'],
            'widgets.*.chart.show_legend' => ['boolean'],
            'widgets.*.chart.show_grid' => ['boolean'],
            'widgets.*.chart.filters' => ['sometimes', 'array', 'max:20'],
            'widgets.*.chart.filters.*' => ['required', 'array:id,field,operator,value'],
            'widgets.*.chart.filters.*.id' => ['sometimes', 'string', 'max:100'],
            'widgets.*.chart.filters.*.field' => ['required', 'integer'],
            'widgets.*.chart.filters.*.operator' => ['required', Rule::in(['=', '!=', 'contains', '>', '>=', '<', '<='])],
            'widgets.*.chart.filters.*.value' => ['required', 'string', 'max:255'],
        ]);
        foreach ($data['widgets'] as $widget) {
            if ($widget['x'] + $widget['w'] > 12 || ($widget['type'] === 'article' && empty($widget['article_id']))) {
                throw ValidationException::withMessages(['widgets' => 'Ungültiges Widget oder ungültige Rasterposition.']);
            }
            if ($widget['type'] === 'collection_table') {
                $ids = $widget['property_ids'] ?? [];
                $collection = $workspace->collections()->whereKey($widget['collection_id'] ?? null)->first();
                if (! $collection || $collection->properties()->whereIn('id', $ids)->count() !== count($ids)) {
                    throw ValidationException::withMessages(['widgets' => 'Ungültige Collection oder Properties.']);
                }
            }
            if ($widget['type'] === 'chart') {
                $collection = $workspace->collections()->with('properties')->whereKey($widget['collection_id'] ?? null)->first();
                $chart = $widget['chart'] ?? null;
                if (! $collection || ! $chart) {
                    throw ValidationException::withMessages(['widgets' => 'Diagramm benötigt eine Collection und Einstellungen.']);
                }
                $categoryId = $chart['category']['property_id'] ?? null;
                $category = $collection->properties->firstWhere('id', $categoryId);
                if (($categoryId !== null && (! $category || ! in_array($category->type, ['text', 'select', 'boolean', 'date', 'number'], true))) || (($chart['category']['date_interval'] ?? null) !== null && $category?->type !== 'date')) {
                    throw ValidationException::withMessages(['widgets' => 'Ungültige Kategorie.']);
                }
                foreach ($chart['series'] as $series) {
                    $property = $collection->properties->firstWhere('id', $series['property_id'] ?? null);
                    if ($series['aggregation'] === 'count' && ($series['property_id'] ?? null) !== null) {
                        throw ValidationException::withMessages(['widgets' => 'Anzahl benötigt keine Zahlen-Property.']);
                    }
                    if ($series['aggregation'] !== 'count' && (! $property || ! in_array($property->type, ['number', 'formula'], true))) {
                        throw ValidationException::withMessages(['widgets' => 'Datenreihen benötigen eine Zahlen- oder Formel-Property.']);
                    }
                    if ($series['aggregation'] !== 'count' && ! empty($series['filters'])) {
                        throw ValidationException::withMessages(['widgets' => 'Bedingungen sind nur für Anzahl verfügbar.']);
                    }
                }
                $filters = $chart['filters'] ?? [];
                foreach ($chart['series'] as $series) {
                    foreach ($series['filters'] ?? [] as $filter) {
                        $filters[] = $filter;
                    }
                }
                foreach ($filters as $filter) {
                    $property = $collection->properties->firstWhere('id', (int) $filter['field']);
                    $operators = match ($property?->type) {
                        'text' => ['=', '!=', 'contains'],
                        'number', 'formula', 'date' => ['=', '!=', '>', '>=', '<', '<='],
                        'boolean', 'select', 'status' => ['=', '!='],
                        default => [],
                    };
                    if (! $property || ! in_array($filter['operator'], $operators, true)
                        || (in_array($property->type, ['number', 'formula'], true) && ! is_numeric($filter['value']))
                        || ($property->type === 'date' && (! preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $filter['value'], $dateParts) || ! checkdate((int) $dateParts[2], (int) $dateParts[3], (int) $dateParts[1])))
                        || ($property->type === 'boolean' && ! in_array($filter['value'], ['true', 'false'], true))
                        || (in_array($property->type, ['select', 'status'], true) && ! $property->options()->whereKey($filter['value'])->exists())) {
                        throw ValidationException::withMessages(['widgets' => 'Ungültiger Diagrammfilter.']);
                    }
                }
            }
        }
        $workspace->forceFill(['dashboard' => $data['widgets']])->save();

        return response()->json(['widgets' => $workspace->dashboard]);
    }

    /** @return array<int, array{properties: \Illuminate\Database\Eloquent\Collection<int, Property>, entries: \Illuminate\Database\Eloquent\Collection<int, Article>}> */
    private function dashboardTables(Workspace $workspace, FormulaService $formulaService): array
    {
        $ids = collect($workspace->dashboard ?? [])->whereIn('type', ['collection_table', 'chart'])->pluck('collection_id')->filter();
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
