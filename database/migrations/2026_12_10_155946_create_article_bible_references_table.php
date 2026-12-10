<?php

use App\Actions\BibleReferenceIndex;
use App\Models\ArticleDocument;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('article_bible_references', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('article_id')->constrained()->cascadeOnDelete();
            $table->string('block_id')->nullable();
            $table->string('book', 64);
            $table->unsignedSmallInteger('chapter');
            $table->unsignedSmallInteger('verse_start');
            $table->unsignedSmallInteger('verse_end');
            $table->string('label');
            $table->string('translation')->nullable();
            $table->index(['book', 'chapter', 'verse_start', 'verse_end'], 'bible_reference_lookup');
        });

        ArticleDocument::query()->whereHas('article')->lazyById()->each(fn (ArticleDocument $document) => app(BibleReferenceIndex::class)->update($document));
    }

    public function down(): void
    {
        Schema::dropIfExists('article_bible_references');
    }
};
