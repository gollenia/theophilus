<?php

namespace App\Models;

use Database\Factories\WorkspaceFileFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['workspace_id', 'folder_id', 'uploaded_by', 'path', 'original_name', 'mime_type', 'size'])]
class WorkspaceFile extends Model
{
    /** @use HasFactory<WorkspaceFileFactory> */
    use HasFactory;
}
