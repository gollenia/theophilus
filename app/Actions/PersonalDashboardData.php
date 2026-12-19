<?php

namespace App\Actions;

use App\Models\Article;
use App\Models\Collection;
use App\Models\User;
use App\Services\CollectionChartData;
use App\Services\FormulaService;
use Illuminate\Database\Eloquent\Builder;

class PersonalDashboardData
{
    public function __construct(private FormulaService $formulaService) {}

    /** @return Builder<Article> */
    public function accessibleArticles(User $user): Builder
    {
        return Article::query()->where('is_template', false)->where(function (Builder $query) use ($user): void {
            $query->whereHas('workspace.members', fn (Builder $members) => $members->whereKey($user->id))
                ->orWhereHas('shares', fn (Builder $shares) => $shares->where('recipient_user_id', $user->id)->whereNotNull('accepted_at'));
        });
    }

    /** @return Builder<Collection> */
    public function collections(User $user): Builder
    {
        return Collection::query()->whereHas('workspace.members', fn (Builder $members) => $members->whereKey($user->id));
    }

    /**
     * @param  array<int, array<string, mixed>>  $widgets
     * @return array<int, array{properties: mixed, entries: mixed}>
     */
    public function tables(User $user, array $widgets, ?int $previewId = null): array
    {
        $ids = collect($widgets)->whereIn('type', ['collection_table', 'map', 'metric', 'chart', 'countdown'])->pluck('collection_id')->filter();
        if ($previewId) {
            $ids->push($previewId);
        }
        $chartData = new CollectionChartData($this->formulaService);

        return $this->collections($user)->whereIn('id', $ids->unique())
            ->with(['properties.options', 'properties.formula', 'articles.propertyValues.options', 'articles.propertyValues.person:id,name', 'articles.outgoingRelations.targetArticle'])
            ->get()->mapWithKeys(fn (Collection $collection): array => [$collection->id => $chartData->forCollection($collection)])->all();
    }
}
