<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedSmallInteger('task_archive_days')->default(30);
        });
        Schema::table('tasks', function (Blueprint $table) {
            $table->timestamp('archived_at')->nullable();
            $table->timestamp('archive_restored_at')->nullable();
            $table->index(['user_id', 'status', 'completed_at', 'id']);
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropIndex(['user_id', 'status', 'completed_at', 'id']);
            $table->dropColumn(['archived_at', 'archive_restored_at']);
        });
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('task_archive_days'));
    }
};
