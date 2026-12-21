<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('task_subtasks', function (Blueprint $table): void {
            $table->string('status')->default('pending');
        });
        DB::table('task_subtasks')->where('completed', true)->update(['status' => 'completed', 'progress' => 100]);
        DB::table('task_subtasks')->where('completed', false)->where('progress', '>', 0)->update(['status' => 'in_progress']);
    }

    public function down(): void
    {
        Schema::table('task_subtasks', function (Blueprint $table): void {
            $table->dropColumn('status');
        });
    }
};
