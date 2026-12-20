<?php

namespace App\Models;

use Database\Factories\TaskTagFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TaskTag extends Model
{
    /** @use HasFactory<TaskTagFactory> */
    use HasFactory;

    protected $guarded = [];
}
