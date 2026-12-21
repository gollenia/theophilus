<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Database\Factories\TaskFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property CarbonInterface|null $remind_at
 * @property Carbon|null $due_date
 * @property Carbon|null $recurrence_anchor_date
 * @property 'daily'|'weekly'|'monthly'|'yearly'|null $recurrence_interval
 */
class Task extends Model
{
    /** @use HasFactory<TaskFactory> */
    use HasFactory;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['completed_at' => 'datetime', 'due_date' => 'date:Y-m-d', 'recurrence_anchor_date' => 'date:Y-m-d', 'remind_at' => 'datetime', 'reminded_at' => 'datetime'];
    }

    /** @return HasMany<TaskSubtask, $this> */
    public function subtasks(): HasMany
    {
        return $this->hasMany(TaskSubtask::class)->orderBy('position')->orderBy('id');
    }

    /** @return BelongsToMany<TaskTag, $this> */
    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(TaskTag::class, 'tag_task', 'task_id', 'tag_id');
    }

    /** @return BelongsToMany<Article, $this> */
    public function articles(): BelongsToMany
    {
        return $this->belongsToMany(Article::class, 'task_articles');
    }

    /** @return HasMany<TaskAttachment, $this> */
    public function attachments(): HasMany
    {
        return $this->allAttachments()->whereNull('subtask_id');
    }

    /** @return HasMany<TaskAttachment, $this> */
    public function allAttachments(): HasMany
    {
        return $this->hasMany(TaskAttachment::class);
    }
}
