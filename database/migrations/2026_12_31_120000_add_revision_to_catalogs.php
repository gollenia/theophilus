<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('catalogs', fn (Blueprint $table) => $table->uuid('revision')->nullable());
        DB::table('catalogs')->whereNull('revision')->update(['revision' => (string) Str::uuid()]);
    }

    public function down(): void
    {
        Schema::table('catalogs', fn (Blueprint $table) => $table->dropColumn('revision'));
    }
};
