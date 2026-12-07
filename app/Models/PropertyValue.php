<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Carbon;

/** @property Carbon|null $value_date */
#[Fillable(['value_text', 'value_number', 'value_boolean', 'value_date', 'value_datetime'])]
class PropertyValue extends Model
{
    protected function casts(): array
    {
        return ['value_boolean' => 'boolean', 'value_date' => 'date', 'value_datetime' => 'datetime'];
    }

    /** @return BelongsTo<Article, $this> */
    public function article(): BelongsTo
    {
        return $this->belongsTo(Article::class);
    }

    /** @return BelongsTo<User, $this> */
    public function person(): BelongsTo
    {
        return $this->belongsTo(User::class, 'value_user_id');
    }

    /** @return BelongsTo<Property, $this> */
    public function property(): BelongsTo
    {
        return $this->belongsTo(Property::class);
    }

    /** @return BelongsToMany<PropertyOption, $this> */
    public function options(): BelongsToMany
    {
        return $this->belongsToMany(PropertyOption::class, 'property_value_options');
    }
}
