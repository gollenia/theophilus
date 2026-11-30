<?php

namespace App\Models;

use Database\Factories\PropertyFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

#[Fillable(['key', 'name', 'type', 'configuration', 'position', 'is_required'])]
class Property extends Model
{
    /** @use HasFactory<PropertyFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return ['configuration' => 'array', 'is_required' => 'boolean'];
    }

    public function collection(): BelongsTo
    {
        return $this->belongsTo(Collection::class);
    }

    public function options(): HasMany
    {
        return $this->hasMany(PropertyOption::class);
    }

    public function values(): HasMany
    {
        return $this->hasMany(PropertyValue::class);
    }

    public function formula(): HasOne
    {
        return $this->hasOne(PropertyFormula::class);
    }

    public function dependencies(): HasMany
    {
        return $this->hasMany(PropertyDependency::class);
    }

    public function rollup(): HasOne
    {
        return $this->hasOne(PropertyRollup::class);
    }
}
