<?php

namespace Database\Factories;

use App\Models\Article;
use App\Models\MediaAsset;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<MediaAsset> */
class MediaAssetFactory extends Factory
{
    public function definition(): array
    {
        return ['workspace_id' => Workspace::factory()->state(['name' => fake()->company(), 'slug' => fake()->unique()->slug()]), 'article_id' => Article::factory(), 'uploaded_by' => User::factory(), 'path' => 'media/'.fake()->uuid().'.png', 'original_name' => 'bild.png', 'mime_type' => 'image/png', 'size' => 100];
    }
}
