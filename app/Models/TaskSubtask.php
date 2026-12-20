<?php

namespace App\Models;

use Database\Factories\TaskSubtaskFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TaskSubtask extends Model
{
    /** @use HasFactory<TaskSubtaskFactory> */
    use HasFactory;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['completed' => 'boolean'];
    }
}
