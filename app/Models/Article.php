<?php

namespace App\Models;

use App\Jobs\GenerateArticleEmbeddings;
use App\Services\ArticlePublicId;
use Database\Factories\ArticleFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

/**
 * @property int|null $template_collection_id
 * @property int|null $collection_id
 * @property int|null $created_by
 * @property int|null $updated_by
 * @property bool $mcp_created
 * @property string|null $visited_at
 * @property string|null $public_uuid
 * @property-read string|null $public_id
 */
#[Fillable(['title', 'slug', 'icon', 'icon_type', 'summary'])]
class Article extends Model
{
    /** @use HasFactory<ArticleFactory> */
    use HasFactory, SoftDeletes;

    protected $appends = ['public_id'];

    protected $hidden = ['public_uuid'];

    public function getPublicIdAttribute(): ?string
    {
        $uuid = $this->getAttribute('public_uuid');

        return is_string($uuid) ? ArticlePublicId::encode($uuid) : null;
    }

    protected function casts(): array
    {
        return ['cover_media_id' => 'integer', 'cover_focus_x' => 'integer', 'cover_focus_y' => 'integer', 'mcp_created' => 'boolean'];
    }

    /** @return HasMany<Comment, $this> */
    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class);
    }

    /** @return BelongsTo<Collection, $this> */
    public function collection(): BelongsTo
    {
        return $this->belongsTo(Collection::class);
    }

    /** @return BelongsTo<User, $this> */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** @return HasOne<ArticleDocument, $this> */
    public function document(): HasOne
    {
        return $this->hasOne(ArticleDocument::class);
    }

    /** @return HasMany<ArticleLink, $this> */
    public function incomingLinks(): HasMany
    {
        return $this->hasMany(ArticleLink::class, 'target_article_id');
    }

    /** @return HasMany<ArticleRelation, $this> */
    public function incomingRelations(): HasMany
    {
        return $this->hasMany(ArticleRelation::class, 'target_article_id');
    }

    /** @return HasMany<ArticleLink, $this> */
    public function outgoingLinks(): HasMany
    {
        return $this->hasMany(ArticleLink::class, 'source_article_id');
    }

    /** @return HasMany<ArticleRelation, $this> */
    public function outgoingRelations(): HasMany
    {
        return $this->hasMany(ArticleRelation::class, 'source_article_id');
    }

    /** @return MorphOne<NavigationNode, $this> */
    public function navigationNode(): MorphOne
    {
        return $this->morphOne(NavigationNode::class, 'navigable');
    }

    /** @return HasMany<PropertyValue, $this> */
    public function propertyValues(): HasMany
    {
        return $this->hasMany(PropertyValue::class);
    }

    /** @return HasMany<ArticleSearchSegment, $this> */
    public function searchSegments(): HasMany
    {
        return $this->hasMany(ArticleSearchSegment::class);
    }

    /** @return HasMany<ArticleShare, $this> */
    public function shares(): HasMany
    {
        return $this->hasMany(ArticleShare::class);
    }

    /** @return BelongsTo<User, $this> */
    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    /** @return BelongsTo<Workspace, $this> */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    protected static function booted(): void
    {
        static::creating(function (self $article): void {
            $article->public_uuid = (string) Str::uuid();
        });

        static::deleted(function (self $article): void {
            Collection::query()->where('default_template_id', $article->id)->update(['default_template_id' => null]);
            $article->navigationNode()->delete();
            GenerateArticleEmbeddings::dispatch($article->id)
                ->onConnection('database')
                ->afterCommit();
        });
    }
}
