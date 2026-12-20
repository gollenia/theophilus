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
        Schema::create('tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('workspace_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('status')->default('pending');
            $table->date('due_date')->nullable();
            $table->time('due_time')->nullable();
            $table->string('timezone')->default('UTC');
            $table->unsignedInteger('reminder_minutes')->nullable();
            $table->timestamp('remind_at')->nullable()->index();
            $table->timestamp('reminded_at')->nullable();
            $table->string('recurrence_interval')->nullable();
            $table->string('recurrence_basis')->nullable();
            $table->date('recurrence_anchor_date')->nullable();
            $table->foreignId('previous_task_id')->nullable()->unique()->constrained('tasks')->nullOnDelete();
            $table->timestamps();
            $table->index(['user_id', 'status', 'due_date']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('tasks');
    }
};
