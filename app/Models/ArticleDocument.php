<?php

namespace App\Models;

use App\Actions\DocumentTags;
use App\Actions\UpdateArticleSearchSegments;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** @property array<array-key, mixed>|null $content */
#[Fillable(['format', 'schema_version', 'content', 'content_version', 'full_width', 'header_layout', 'cover_original_size', 'font_family'])]
class ArticleDocument extends Model
{
    protected function casts(): array
    {
        return ['content' => 'array', 'full_width' => 'boolean', 'cover_original_size' => 'boolean'];
    }

    /** @return BelongsTo<Article, $this> */
    public function article(): BelongsTo
    {
        return $this->belongsTo(Article::class);
    }

    protected static function booted(): void
    {
        static::saved(function (self $document): void {
            app(DocumentTags::class)->sync($document);
            app(UpdateArticleSearchSegments::class)->handle($document);
        });
    }
}
