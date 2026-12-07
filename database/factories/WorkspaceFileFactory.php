<?php

namespace Database\Factories;

use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<WorkspaceFile>
 */
class WorkspaceFileFactory extends Factory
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
            'uploaded_by' => User::factory(),
            'folder_id' => null,
            'path' => 'workspace-files/'.fake()->uuid().'.pdf',
            'original_name' => 'Dokument.pdf',
            'mime_type' => 'application/pdf',
            'size' => 100,
        ];
    }
}
