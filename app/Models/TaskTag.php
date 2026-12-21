<?php

namespace App\Models;

use Database\Factories\TaskTagFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class TaskTag extends Tag
{
    /** @use HasFactory<TaskTagFactory> */
    use HasFactory;

    protected $guarded = [];
}
