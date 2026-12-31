<?php

use App\Services\LibraryUsage;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('article_documents', function (Blueprint $table) {
            $table->json('media_ids')->nullable();
            $table->json('file_ids')->nullable();
        });

        foreach (DB::table('article_documents')->select(['id', 'content', 'content_version'])->lazyById(100) as $row) {
            $refs = LibraryUsage::references(json_decode($row->content ?? '[]', true, flags: JSON_THROW_ON_ERROR) ?? []);
            if ($refs['media_ids'] !== null || $refs['file_ids'] !== null) {
                DB::table('article_documents')->where('id', $row->id)->where('content_version', $row->content_version)->update($refs);
            }
        }
    }

    public function down(): void
    {
        Schema::table('article_documents', fn (Blueprint $table) => $table->dropColumn(['media_ids', 'file_ids']));
    }
};
