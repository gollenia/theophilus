<?php

namespace Database\Factories;

use App\Models\FileFolder;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<FileFolder>
 */
class FileFolderFactory extends Factory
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
