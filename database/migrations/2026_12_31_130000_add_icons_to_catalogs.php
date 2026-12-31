<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('catalogs', function (Blueprint $table) {
            $table->string('icon_type', 16)->nullable();
            $table->string('icon')->nullable();
            $table->string('icon_color', 32)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('catalogs', fn (Blueprint $table) => $table->dropColumn(['icon_type', 'icon', 'icon_color']));
    }
};
