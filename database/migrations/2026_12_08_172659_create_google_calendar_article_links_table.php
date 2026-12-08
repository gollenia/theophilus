<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('google_calendar_article_links', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->char('calendar_hash', 64);
            $table->char('event_hash', 64);
            $table->foreignId('article_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'calendar_hash', 'event_hash', 'article_id'], 'calendar_article_link_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('google_calendar_article_links');
    }
};
