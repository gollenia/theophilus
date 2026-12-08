<?php

namespace Database\Factories;

use App\Models\InboxItem;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<InboxItem>
 */
class InboxItemFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'recipient_id' => User::factory(),
            'workspace_id' => Workspace::factory()->state(['name' => fake()->company(), 'slug' => fake()->unique()->slug()]),
            'type' => 'workspace_shared',
        ];
    }
}
