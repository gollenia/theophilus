<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['original_name', 'size', 'mime_type', 'path'])]
class IdeaAudio extends Model
{
    protected $table = 'idea_audios';

    protected $visible = ['id', 'original_name', 'size'];
}
