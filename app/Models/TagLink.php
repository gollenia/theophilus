<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TagLink extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected $hidden = ['prefix', 'suffix'];

    protected function casts(): array
    {
        return ['orphan' => 'boolean'];
    }
}
