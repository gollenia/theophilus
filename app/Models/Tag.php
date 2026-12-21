<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int|null $user_id
 * @property int|null $workspace_id
 * @property string $name
 * @property string|null $global_name
 */
class Tag extends Model
{
    protected $table = 'tags';

    protected $guarded = [];

    protected $hidden = ['global_name', 'user_id', 'created_at', 'updated_at', 'pivot'];

    /** @return Builder<self> */
    public static function visible(User $user): Builder
    {
        return self::query()->where(function (Builder $q) use ($user) {
            $q->where('user_id', $user->id)->orWhereIn('workspace_id', $user->workspaces()->select('workspaces.id'))
                ->orWhere(fn (Builder $q) => $q->whereNull('user_id')->whereNull('workspace_id'));
        });
    }

    public function scopeName(): string
    {
        return $this->user_id !== null ? 'personal' : ($this->workspace_id !== null ? 'workspace' : 'global');
    }

    public function manageable(User $user, bool $delete = false): bool
    {
        return match ($this->scopeName()) {
            'personal' => $this->user_id === $user->id,
            'workspace' => $user->workspaces()->whereKey($this->workspace_id)->wherePivotIn('role', $delete ? ['owner'] : ['owner', 'editor'])->exists(),
            default => (bool) $user->is_admin,
        };
    }
}
