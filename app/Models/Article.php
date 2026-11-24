<?php

namespace App\Models;

use App\Jobs\GenerateArticleEmbeddings;
use Database\Factories\ArticleFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphOne;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable(['title', 'slug', 'icon', 'icon_type'])]
class Article extends Model
{
    /** @use HasFactory<ArticleFactory> */
    use HasFactory, SoftDeletes;

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    public function collection(): BelongsTo
    {
        return $this->belongsTo(Collection::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function document(): HasOne
    {
        return $this->hasOne(ArticleDocument::class);
    }

    public function incomingLinks(): HasMany
    {
        return $this->hasMany(ArticleLink::class, 'target_article_id');
    }

    public function incomingRelations(): HasMany
    {
        return $this->hasMany(ArticleRelation::class, 'target_article_id');
    }

    public function outgoingLinks(): HasMany
    {
        return $this->hasMany(ArticleLink::class, 'source_article_id');
    }

    public function outgoingRelations(): HasMany
    {
        return $this->hasMany(ArticleRelation::class, 'source_article_id');
    }

    public function navigationNode(): MorphOne
    {
        return $this->morphOne(NavigationNode::class, 'navigable');
    }

    public function propertyValues(): HasMany
    {
        return $this->hasMany(PropertyValue::class);
    }

    /** @return HasMany<ArticleSearchSegment, $this> */
    public function searchSegments(): HasMany
    {
        return $this->hasMany(ArticleSearchSegment::class);
    }

    public function shares(): HasMany
    {
        return $this->hasMany(ArticleShare::class);
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    protected static function booted(): void
    {
        static::deleted(function (self $article): void {
            $article->navigationNode()->delete();
            GenerateArticleEmbeddings::dispatch($article->id)
                ->onConnection('database')
                ->afterCommit();
        });
    }
}
