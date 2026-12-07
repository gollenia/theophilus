<?php

namespace Database\Seeders;

use App\Models\Workspace;
use App\Models\WorkspaceFile;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;

class WorkspaceFileSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        foreach (Workspace::query()->get() as $workspace) {
            $path = 'workspace-files/example-'.$workspace->id.'.txt';
            Storage::disk('local')->put($path, "Beispieldatei\n");
            WorkspaceFile::query()->firstOrCreate(['workspace_id' => $workspace->id, 'path' => $path], [
                'original_name' => 'Beispiel.txt', 'mime_type' => 'text/plain', 'size' => strlen("Beispieldatei\n"),
            ]);
        }
    }
}
