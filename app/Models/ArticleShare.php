<?php

namespace App\Models;

use Database\Factories\ArticleShareFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** @property bool $show_properties */
#[Fillable(['show_properties', 'recipient_email', 'permission', 'token_hash', 'expires_at'])]
class ArticleShare extends Model
{
    /** @use HasFactory<ArticleShareFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return ['show_properties' => 'boolean', 'accepted_at' => 'datetime', 'expires_at' => 'datetime'];
    }

    /** @return BelongsTo<Article, $this> */
    public function article(): BelongsTo
    {
        return $this->belongsTo(Article::class);
    }

    /** @return BelongsTo<User, $this> */
    public function inviter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'invited_by');
    }

    /** @return BelongsTo<User, $this> */
    public function recipient(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recipient_user_id');
    }
}
