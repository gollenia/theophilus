<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** @property array<array-key, mixed>|null $settings */
#[Fillable(['property_id', 'field', 'position', 'width', 'settings'])]
class ViewColumn extends Model
{
    protected function casts(): array
    {
        return ['settings' => 'array'];
    }

    /** @return BelongsTo<View, $this> */
    public function view(): BelongsTo
    {
        return $this->belongsTo(View::class);
    }

    /** @return BelongsTo<Property, $this> */
    public function property(): BelongsTo
    {
        return $this->belongsTo(Property::class);
    }
}
