<?php

namespace App\Actions;

use App\Models\Article;
use App\Models\Collection;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class PersonalDashboardData
{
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
}
