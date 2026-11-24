<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PropertyDependency extends Model
{
    public function property(): BelongsTo
    {
        return $this->belongsTo(Property::class);
    }

    public function dependency(): BelongsTo
    {
        return $this->belongsTo(Property::class, 'depends_on_property_id');
    }
}
