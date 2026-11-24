<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PropertyRollup extends Model
{
    protected function casts(): array
    {
        return ['filter_definition' => 'array'];
    }

    public function property(): BelongsTo
    {
        return $this->belongsTo(Property::class);
    }

    public function relationProperty(): BelongsTo
    {
        return $this->belongsTo(Property::class, 'relation_property_id');
    }

    public function targetProperty(): BelongsTo
    {
        return $this->belongsTo(Property::class, 'target_property_id');
    }
}
