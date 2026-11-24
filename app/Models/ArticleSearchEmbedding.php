<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['article_search_segment_id', 'model', 'content_hash', 'dimension', 'embedding'])]
class ArticleSearchEmbedding extends Model
{
    /** @return BelongsTo<ArticleSearchSegment, $this> */
    public function segment(): BelongsTo
    {
        return $this->belongsTo(ArticleSearchSegment::class, 'article_search_segment_id');
    }
}
