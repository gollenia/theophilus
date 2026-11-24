<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['workspace_id', 'name', 'presentation_type', 'query_definition', 'settings', 'archived_at'])]
class View extends Model
{
    protected function casts(): array
    {
        return ['query_definition' => 'array', 'settings' => 'array', 'archived_at' => 'datetime'];
    }

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function collection(): BelongsTo
    {
        return $this->belongsTo(Collection::class);
    }

    public function columns(): HasMany
    {
        return $this->hasMany(ViewColumn::class);
    }
}
