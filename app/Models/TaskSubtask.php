<?php

namespace App\Models;

use Database\Factories\TaskSubtaskFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property Carbon|null $start_date
 * @property Carbon|null $due_date
 */
class TaskSubtask extends Model
{
    /** @use HasFactory<TaskSubtaskFactory> */
    use HasFactory;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'completed' => 'boolean', 'progress' => 'integer',
            'start_date' => 'date:Y-m-d', 'due_date' => 'date:Y-m-d',
            'started_at' => 'datetime', 'completed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Article, $this> */
    public function article(): BelongsTo
    {
        return $this->belongsTo(Article::class);
    }

    /** @return HasMany<TaskAttachment, $this> */
    public function attachments(): HasMany
    {
        return $this->hasMany(TaskAttachment::class, 'subtask_id');
    }

    /** @return BelongsToMany<TaskSubtask, $this> */
    public function dependencies(): BelongsToMany
    {
        return $this->belongsToMany(self::class, 'task_subtask_dependencies', 'subtask_id', 'depends_on_id');
    }
}
