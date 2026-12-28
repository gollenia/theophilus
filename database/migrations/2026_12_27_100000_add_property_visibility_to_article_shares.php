<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['article_shares', 'article_public_shares'] as $table) {
            Schema::table($table, fn (Blueprint $schema) => $schema->boolean('show_properties')->default(false));
        }
    }

    public function down(): void
    {
        foreach (['article_shares', 'article_public_shares'] as $table) {
            Schema::table($table, fn (Blueprint $schema) => $schema->dropColumn('show_properties'));
        }
    }
};
