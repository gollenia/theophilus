<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('articles', function (Blueprint $table) {
            $table->uuid('public_uuid')->nullable()->unique();
        });

        DB::table('articles')->select('id')->orderBy('id')->chunkById(500, function ($articles): void {
            foreach ($articles as $article) {
                DB::table('articles')->where('id', $article->id)->update(['public_uuid' => (string) Str::uuid()]);
            }
        });

        Schema::table('articles', function (Blueprint $table) {
            $table->uuid('public_uuid')->nullable(false)->change();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('articles', function (Blueprint $table) {
            $table->dropUnique(['public_uuid']);
            $table->dropColumn('public_uuid');
        });
    }
};
