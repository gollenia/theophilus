<?php

namespace Database\Seeders;

use App\Models\FileFolder;
use App\Models\Workspace;
use Illuminate\Database\Seeder;

class FileFolderSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        foreach (Workspace::query()->get() as $workspace) {
            FileFolder::query()->firstOrCreate(['workspace_id' => $workspace->id, 'parent_id' => null, 'name' => 'Dokumente']);
        }
    }
}
