<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['value', 'label', 'color', 'position', 'is_archived', 'status_group', 'is_default'])]
class PropertyOption extends Model
{
    protected $hidden = ['label_slot'];

    protected function casts(): array
    {
        return ['is_archived' => 'boolean', 'is_default' => 'boolean'];
    }

    /** @return BelongsTo<Property, $this> */
    public function property(): BelongsTo
    {
        return $this->belongsTo(Property::class);
    }
}
