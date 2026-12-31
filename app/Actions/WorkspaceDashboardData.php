<?php

namespace App\Actions;

use App\Models\Article;
use App\Models\Collection;
use App\Models\User;
use App\Models\Workspace;
use App\Services\SidebarData;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;

class WorkspaceDashboardData
{
    public function __construct(private PersonalDashboardData $personal, private DashboardTables $tables) {}

    /** @param array<int, array<string, mixed>> $widgets
     * @return array<string,\Closure>
     */
    public function lazyProps(Workspace|User $scope, array $widgets): array
    {
        $types = array_column($widgets, 'type');
        $ids = array_filter(array_column(array_filter($widgets, fn ($w) => $w['type'] === 'article'), 'article_id'));
        $fields = $this->tables->fields($widgets);
        $collections = null;
        $sources = function () use (&$collections, $scope, $fields) {
            return $collections ??= $fields ? $this->collections($scope)->whereKey(array_keys($fields))->get() : new \Illuminate\Database\Eloquent\Collection;
        };

        return [
            'dashboardArticles' => fn () => $ids ? $this->articles($scope, 'article', $ids) : [],
            'newestArticles' => fn () => in_array('newest', $types, true) ? $this->articles($scope, 'newest') : [],
            'recentArticles' => fn () => in_array('recent', $types, true) ? $this->articles($scope, 'recent') : [],
            'dashboardCollections' => fn () => $sources()->map(fn ($source) => $source->only(['id', 'name']) + ($scope instanceof User ? ['workspace' => $source->getAttribute('workspace')] : []) + ['properties' => []]),
            'dashboardTables' => fn () => request()->integer('dashboard_preview') > 0
                ? $this->preview($scope)
                : $this->tables->load($sources(), $fields),
        ];
    }

    public function options(Workspace|User $scope): ?JsonResponse
    {
        if (! request()->wantsJson() || request()->header('X-Inertia')) {
            return null;
        }
        $option = request()->query('dashboard_options');
        if (request()->integer('dashboard_preview') > 0) {
            return response()->json(['dashboardTables' => $this->preview($scope)]);
        }

        return match ($option) {
            'articles' => response()->json(['dashboardArticles' => $this->articles($scope, 'article')]),
            'collections' => response()->json(['dashboardCollections' => $this->collections($scope)->with('properties')->get()]),
            'recent', 'newest' => response()->json([$option.'Articles' => $this->articles($scope, $option)]),
            default => null,
        };
    }

    /** @return array<int, mixed> */
    private function preview(Workspace|User $scope): array
    {
        $id = request()->integer('dashboard_preview');
        $fields = array_filter(array_map('intval', explode(',', request()->string('dashboard_fields')->toString())));

        return $this->tables->load($this->collections($scope)->whereKey($id)->get(), [$id => $fields], true);
    }

    /** @return Builder<Collection> */
    private function collections(Workspace|User $scope): Builder
    {
        $query = $scope instanceof User ? $this->personal->collections($scope) : Collection::query()->where('workspace_id', $scope->id);
        if ($scope instanceof User) {
            $spaces = app(SidebarData::class)->memberships()->keyBy('id');
            $query->afterQuery(function ($rows) use ($spaces) {
                foreach ($rows as $row) {
                    $row->setAttribute('workspace', $spaces->get($row->workspace_id)?->only(['id', 'name', 'slug']));
                }
            });
        }

        return $query->select(['id', 'workspace_id', 'name'])->orderBy('name');
    }

    /** @param array<int,int> $ids
     * @return \Illuminate\Database\Eloquent\Collection<int,Article>
     */
    private function articles(Workspace|User $scope, string $kind, array $ids = []): \Illuminate\Database\Eloquent\Collection
    {
        $query = $scope instanceof User ? $this->personal->accessibleArticles($scope)
            : Article::query()->where('articles.workspace_id', $scope->id)->where('is_template', false);
        $query->select(['articles.id', 'articles.workspace_id', 'articles.public_uuid', 'articles.title', 'articles.icon', 'articles.icon_type', 'articles.icon_color', 'articles.updated_at']);
        if ($scope instanceof User) {
            // A shared article may belong to a workspace absent from the sidebar.
            $query->join('workspaces as space', 'space.id', '=', 'articles.workspace_id')->addSelect(['space.name as space_name', 'space.slug as space_slug']);
        }
        if ($kind === 'recent') {
            $query->join('article_visits', 'article_visits.article_id', '=', 'articles.id')
                ->where('article_visits.user_id', request()->user()->id)->addSelect('article_visits.visited_at')
                ->orderByDesc('article_visits.visited_at')->orderByDesc('articles.id')->limit(50);
        } elseif ($kind === 'newest') {
            $query->addSelect('articles.created_at')->orderByDesc('articles.created_at')->orderByDesc('articles.id')->limit(50);
        } else {
            $query->addSelect(['cover_image_path', 'cover_focus_x', 'cover_focus_y'])->orderBy('articles.title');
            if ($ids) {
                $query->whereKey($ids);
            }
        }
        $rows = $query->get();
        foreach ($rows as $row) {
            if ($kind === 'recent') {
                $row->visited_at = Carbon::parse($row->visited_at)->toISOString();
            }
            if ($scope instanceof User) {
                $row->setAttribute('workspace', ['id' => $row->workspace_id, 'name' => $row->getAttribute('space_name'), 'slug' => $row->getAttribute('space_slug')]);
                $row->makeHidden(['space_name', 'space_slug']);
            }
        }

        return $rows;
    }
}
