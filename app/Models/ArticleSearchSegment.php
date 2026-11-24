<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['block_id', 'heading_path', 'plain_text', 'indexed_at'])]
class ArticleSearchSegment extends Model
{
    protected function casts(): array
    {
        return ['indexed_at' => 'datetime'];
    }

    /** @return BelongsTo<Article, $this> */
    public function article(): BelongsTo
    {
        return $this->belongsTo(Article::class);
    }

    /** @return HasMany<ArticleSearchEmbedding, $this> */
    public function embeddings(): HasMany
    {
        return $this->hasMany(ArticleSearchEmbedding::class);
    }
}
