<?php

namespace App\Models;

use Database\Factories\CollectionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphOne;

#[Fillable(['name', 'description', 'icon', 'icon_type', 'archived_at'])]
class Collection extends Model
{
    /** @use HasFactory<CollectionFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return ['archived_at' => 'datetime'];
    }

    public function articles(): HasMany
    {
        return $this->hasMany(Article::class);
    }

    public function navigationNode(): MorphOne
    {
        return $this->morphOne(NavigationNode::class, 'navigable');
    }

    public function properties(): HasMany
    {
        return $this->hasMany(Property::class);
    }

    public function views(): HasMany
    {
        return $this->hasMany(View::class);
    }

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }
}
