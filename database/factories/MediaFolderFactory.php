<?php

namespace Database\Factories;

use App\Models\MediaFolder;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MediaFolder>
 */
class MediaFolderFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'workspace_id' => Workspace::factory()->state(['name' => fake()->company(), 'slug' => fake()->unique()->slug()]),
            'name' => fake()->word(),
            'parent_id' => null,
        ];
    }
}
