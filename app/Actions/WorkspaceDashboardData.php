<?php

namespace App\Actions;

use App\Models\Article;
use App\Models\Property;
use App\Models\Workspace;
use App\Services\CollectionChartData;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Carbon;

class WorkspaceDashboardData
{
    public function __construct(private CollectionChartData $chartData) {}

    /**
     * @return array<string, mixed>
     */
    public function props(Workspace $workspace): array
    {
        return [
            'dashboardCollections' => $workspace->collections()->with('properties')->orderBy('name')->get(['id', 'name']),
            'dashboardArticles' => $workspace->articles()->where('is_template', false)->orderBy('title')->get(['id', 'title', 'icon', 'icon_type', 'icon_color', 'cover_image_path', 'cover_focus_x', 'cover_focus_y', 'updated_at']),
            'newestArticles' => $workspace->articles()->where('is_template', false)->orderByDesc('created_at')->orderByDesc('id')->limit(50)->get(['id', 'title', 'icon', 'icon_type', 'icon_color', 'updated_at', 'created_at']),
            'recentArticles' => $workspace->articles()->where('is_template', false)
                ->join('article_visits', 'article_visits.article_id', '=', 'articles.id')
                ->where('article_visits.user_id', request()->user()->id)
                ->orderByDesc('article_visits.visited_at')->orderByDesc('articles.id')
                ->limit(50)->get(['articles.id', 'articles.title', 'articles.icon', 'articles.icon_type', 'articles.icon_color', 'articles.updated_at', 'article_visits.visited_at'])
                ->each(fn ($article) => $article->visited_at = Carbon::parse($article->visited_at)->toISOString()),
        ];
    }

    /**
     * @param array<int, array<string, mixed>> $widgets
     * @return array<int, array{properties: Collection<int, Property>, entries: Collection<int, Article>}> */
    public function tables(Workspace $workspace, array $widgets, int $preview = 0): array
    {
        $ids = collect($widgets)->pluck('collection_id')->filter();
        if ($preview > 0) {
            $ids->push($preview);
        }
        $ids = $ids->unique();

        return $workspace->collections()->whereIn('id', $ids)->with(['properties.options', 'properties.formula', 'articles.propertyValues.options', 'articles.propertyValues.person:id,name', 'articles.outgoingRelations.targetArticle'])->get()->mapWithKeys(
            fn ($collection): array => [$collection->id => $this->chartData->forCollection($collection)],
        )->all();
    }
}
