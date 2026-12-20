<?php

namespace Database\Factories;

use App\Models\Task;
use App\Models\TaskAttachment;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<TaskAttachment> */
class TaskAttachmentFactory extends Factory
{
    public function definition(): array
    {
        return ['task_id' => Task::factory(), 'path' => 'tasks/test.txt', 'original_name' => 'test.txt', 'mime_type' => 'text/plain', 'size' => 4];
    }
}
