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
            $table->date('start_date')->nullable();
            $table->date('due_date')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->unsignedTinyInteger('progress')->default(0);
            $table->unsignedInteger('estimated_minutes')->nullable();
            $table->foreignId('article_id')->nullable()->constrained()->nullOnDelete();
            $table->index('article_id');
        });
        DB::table('task_subtasks')->where('completed', true)->update(['progress' => 100]);

        Schema::create('task_subtask_dependencies', function (Blueprint $table): void {
            $table->foreignId('subtask_id')->constrained('task_subtasks')->cascadeOnDelete();
            $table->foreignId('depends_on_id')->constrained('task_subtasks')->cascadeOnDelete();
            $table->primary(['subtask_id', 'depends_on_id']);
            $table->index('depends_on_id');
        });
        Schema::table('task_attachments', function (Blueprint $table): void {
            $table->foreignId('subtask_id')->nullable()->constrained('task_subtasks')->cascadeOnDelete();
            $table->index('subtask_id');
        });
    }

    public function down(): void
    {
        Schema::table('task_attachments', function (Blueprint $table): void {
            $table->dropIndex(['subtask_id']);
            $table->dropConstrainedForeignId('subtask_id');
        });
        Schema::dropIfExists('task_subtask_dependencies');
        Schema::table('task_subtasks', function (Blueprint $table): void {
            $table->dropIndex(['article_id']);
            $table->dropConstrainedForeignId('article_id');
            $table->dropColumn(['start_date', 'due_date', 'started_at', 'completed_at', 'progress', 'estimated_minutes']);
        });
    }
};
