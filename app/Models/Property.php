<?php

namespace App\Models;

use Database\Factories\PropertyFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/** @property array<array-key, mixed>|null $configuration */
#[Fillable(['key', 'name', 'type', 'configuration', 'position', 'is_required'])]
class Property extends Model
{
    /** @use HasFactory<PropertyFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return ['configuration' => 'array', 'is_required' => 'boolean'];
    }

    /** @return BelongsTo<Collection, $this> */
    public function collection(): BelongsTo
    {
        return $this->belongsTo(Collection::class);
    }

    /** @return HasMany<PropertyOption, $this> */
    public function options(): HasMany
    {
        return $this->hasMany(PropertyOption::class);
    }

    /** @return HasMany<PropertyValue, $this> */
    public function values(): HasMany
    {
        return $this->hasMany(PropertyValue::class);
    }

    /** @return HasOne<PropertyFormula, $this> */
    public function formula(): HasOne
    {
        return $this->hasOne(PropertyFormula::class);
    }

    /** @return HasMany<PropertyDependency, $this> */
    public function dependencies(): HasMany
    {
        return $this->hasMany(PropertyDependency::class);
    }

    /** @return HasOne<PropertyRollup, $this> */
    public function rollup(): HasOne
    {
        return $this->hasOne(PropertyRollup::class);
    }
}
