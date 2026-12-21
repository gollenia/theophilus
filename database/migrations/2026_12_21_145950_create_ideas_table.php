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
        Schema::create('ideas', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title')->default('');
            $table->text('plain_text');
            $table->json('content');
            $table->boolean('has_audio')->default(false);
            $table->unsignedInteger('version')->default(1);
            $table->index(['user_id', 'updated_at']);
            $table->timestamps();
        });

        Schema::create('idea_audios', function (Blueprint $table) {
            $table->id();
            $table->foreignUuid('idea_id')->constrained()->cascadeOnDelete();
            $table->string('path');
            $table->string('original_name');
            $table->string('mime_type');
            $table->unsignedBigInteger('size');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('idea_audios');
        Schema::dropIfExists('ideas');
    }
};
