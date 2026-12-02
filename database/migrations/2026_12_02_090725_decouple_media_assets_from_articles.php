<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('media_assets', function (Blueprint $table) {
            $table->dropForeign(['article_id']);
            $table->foreign('article_id')->references('id')->on('articles')->nullOnDelete();
        });
        Schema::table('articles', function (Blueprint $table) {
            $table->foreignId('cover_media_id')->nullable()->constrained('media_assets')->restrictOnDelete();
        });

        DB::table('articles')->whereNotNull('cover_image_path')->orderBy('id')->chunkById(100, function ($articles): void {
            foreach ($articles as $article) {
                $path = $article->cover_image_path;
                $disk = Storage::disk('local');
                $exists = $disk->exists($path);
                $id = DB::table('media_assets')->insertGetId([
                    'workspace_id' => $article->workspace_id,
                    'uploaded_by' => $article->created_by,
                    'path' => $path,
                    'original_name' => basename($path),
                    'mime_type' => $exists ? ($disk->mimeType($path) ?: 'application/octet-stream') : 'application/octet-stream',
                    'size' => $exists ? $disk->size($path) : 0,
                    'created_at' => $article->created_at,
                    'updated_at' => $article->updated_at,
                ]);
                DB::table('articles')->where('id', $article->id)->update(['cover_media_id' => $id]);
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('articles', function (Blueprint $table) {
            $table->dropConstrainedForeignId('cover_media_id');
        });
        Schema::table('media_assets', function (Blueprint $table) {
            $table->dropForeign(['article_id']);
            $table->foreign('article_id')->references('id')->on('articles')->cascadeOnDelete();
        });
    }
};
