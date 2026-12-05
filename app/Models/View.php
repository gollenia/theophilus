<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property array<array-key, mixed>|null $query_definition
 * @property array<array-key, mixed>|null $settings
 */
#[Fillable(['workspace_id', 'name', 'presentation_type', 'query_definition', 'settings', 'archived_at'])]
class View extends Model
{
    protected function casts(): array
    {
        return ['query_definition' => 'array', 'settings' => 'array', 'archived_at' => 'datetime'];
    }

    /** @return BelongsTo<Workspace, $this> */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    /** @return BelongsTo<Collection, $this> */
    public function collection(): BelongsTo
    {
        return $this->belongsTo(Collection::class);
    }

    /** @return HasMany<ViewColumn, $this> */
    public function columns(): HasMany
    {
        return $this->hasMany(ViewColumn::class);
    }
}
