<?php

namespace App\Models;

use App\Events\InboxItemCreated;
use Database\Factories\InboxItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property array{title?: string, content?: array<mixed>, before?: array<mixed>, parent_node_id?: int|null, base_version?: int, native_blocks?: bool, icon?: string, before_icon?: array{icon: string|null, icon_type: string|null, icon_path: string|null}, task_id?: int}|null $payload
 * @property Carbon|null $read_at
 */
#[Fillable(['recipient_id', 'actor_id', 'workspace_id', 'article_id', 'type', 'title', 'payload', 'read_at', 'flagged'])]
class InboxItem extends Model
{
    /** @use HasFactory<InboxItemFactory> */
    use HasFactory;

    protected static function booted(): void
    {
        static::created(fn (InboxItem $item) => InboxItemCreated::dispatch((int) $item->recipient_id, (int) $item->id));
    }

    protected function casts(): array
    {
        return ['payload' => 'array', 'read_at' => 'datetime', 'flagged' => 'boolean'];
    }

    /** @return BelongsTo<Workspace, $this> */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    /** @return BelongsTo<Article, $this> */
    public function article(): BelongsTo
    {
        return $this->belongsTo(Article::class);
    }

    /** @return BelongsTo<User, $this> */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
