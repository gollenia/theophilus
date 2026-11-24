<?php

namespace App\Policies;

use App\Models\Article;
use App\Models\User;

class ArticlePolicy
{
    /**
     * Determine whether the user can view any models.
     */
    public function viewAny(User $user): bool
    {
        return $user->workspaces()->exists();
    }

    /**
     * Determine whether the user can view the model.
     */
    public function view(User $user, Article $article): bool
    {
        return $user->workspaces()->whereKey($article->workspace_id)->exists()
            || $article->shares()->where('recipient_user_id', $user->id)->whereNotNull('accepted_at')->exists();
    }

    /**
     * Determine whether the user can create models.
     */
    public function create(User $user): bool
    {
        return true;
    }

    /**
     * Determine whether the user can update the model.
     */
    public function update(User $user, Article $article): bool
    {
        return $user->workspaces()->whereKey($article->workspace_id)->wherePivotIn('role', ['owner', 'editor'])->exists()
            || $article->shares()->where('recipient_user_id', $user->id)->whereNotNull('accepted_at')->where('permission', 'edit')->exists();
    }

    /**
     * Determine whether the user can delete the model.
     */
    public function delete(User $user, Article $article): bool
    {
        return $user->workspaces()->whereKey($article->workspace_id)->wherePivot('role', 'owner')->exists();
    }

    /**
     * Determine whether the user can restore the model.
     */
    public function restore(User $user, Article $article): bool
    {
        return false;
    }

    /**
     * Determine whether the user can permanently delete the model.
     */
    public function forceDelete(User $user, Article $article): bool
    {
        return false;
    }
}
