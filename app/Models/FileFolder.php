<?php

namespace App\Models;

use Database\Factories\FileFolderFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['workspace_id', 'parent_id', 'name'])]
class FileFolder extends Model
{
    /** @use HasFactory<FileFolderFactory> */
    use HasFactory;
}
