<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** @property string $embedding */
#[Fillable(['article_search_segment_id', 'model', 'content_hash', 'dimension', 'embedding'])]
class ArticleSearchEmbedding extends Model
{
    /** @return Attribute<string, string> */
    protected function embedding(): Attribute
    {
        return Attribute::make(
            get: function (mixed $value): mixed {
                if (! is_resource($value)) {
                    return $value;
                }

                rewind($value);
                $bytes = stream_get_contents($value);
                if ($bytes === false) {
                    throw new \RuntimeException('Embedding konnte nicht gelesen werden.');
                }

                return $bytes;
            },
            set: function (string $value): mixed {
                if ($this->getConnection()->getDriverName() !== 'pgsql') {
                    return $value;
                }

                $stream = fopen('php://temp', 'w+b');
                if ($stream === false || fwrite($stream, $value) !== strlen($value)) {
                    throw new \RuntimeException('Embedding konnte nicht gespeichert werden.');
                }
                rewind($stream);

                return $stream;
            },
        );
    }

    /** @return BelongsTo<ArticleSearchSegment, $this> */
    public function segment(): BelongsTo
    {
        return $this->belongsTo(ArticleSearchSegment::class, 'article_search_segment_id');
    }
}
