<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('articles', function (Blueprint $table) {
            $table->string('icon_color', 16)->nullable();
        });
        Schema::table('collections', function (Blueprint $table) {
            $table->string('icon_color', 16)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('articles', function (Blueprint $table) {
            $table->dropColumn('icon_color');
        });
        Schema::table('collections', function (Blueprint $table) {
            $table->dropColumn('icon_color');
        });
    }
};
