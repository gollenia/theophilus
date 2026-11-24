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
        Schema::create('article_search_embeddings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('article_search_segment_id')->constrained()->cascadeOnDelete();
            $table->string('model');
            $table->string('content_hash', 64);
            $table->unsignedSmallInteger('dimension');
            $table->binary('embedding');
            $table->timestamps();

            $table->unique(['article_search_segment_id', 'model']);
            $table->index(['model', 'content_hash']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('article_search_embeddings');
    }
};
