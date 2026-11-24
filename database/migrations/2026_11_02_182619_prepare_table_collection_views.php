<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::table('views')->where('presentation_type', 'list')->update(['presentation_type' => 'table', 'query_definition' => json_encode(['sorts' => []])]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('views')->where('presentation_type', 'table')->update(['presentation_type' => 'list']);
    }
};
