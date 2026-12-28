<?php

namespace App\Models;

use Database\Factories\ArticlePublicShareFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** @property bool $show_properties */
class ArticlePublicShare extends Model
{
    /** @use HasFactory<ArticlePublicShareFactory> */
    use HasFactory;

    protected $guarded = [];

    protected $hidden = ['token', 'token_hash', 'password_hash'];

    protected function casts(): array
    {
        return ['show_properties' => 'boolean', 'token' => 'encrypted'];
    }

    /** @return BelongsTo<Article, $this> */
    public function article(): BelongsTo
    {
        return $this->belongsTo(Article::class);
    }
}
