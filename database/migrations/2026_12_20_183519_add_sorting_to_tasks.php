<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->timestamp('completed_at')->nullable();
            $table->unsignedBigInteger('list_position')->nullable();
            $table->unsignedBigInteger('kanban_position')->nullable();
        });
        Schema::table('users', function (Blueprint $table) {
            $table->string('task_list_sort', 16)->default('due');
            $table->string('task_kanban_sort', 16)->default('due');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropColumn(['completed_at', 'list_position', 'kanban_position']);
        });
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['task_list_sort', 'task_kanban_sort']);
        });
    }
};
