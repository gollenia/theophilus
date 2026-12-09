<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('audio_transcriptions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('article_id')->constrained()->cascadeOnDelete();
            $table->foreignId('workspace_file_id')->constrained()->cascadeOnDelete();
            $table->string('block_id');
            $table->string('provider', 32)->default('openai');
            $table->string('status', 20);
            $table->longText('transcript')->nullable();
            $table->text('error')->nullable();
            $table->timestamps();
            $table->unique(['article_id', 'block_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audio_transcriptions');
    }
};
