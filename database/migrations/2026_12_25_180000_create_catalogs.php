<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('catalogs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
            $table->string('code', 100);
            $table->string('name')->nullable();
            $table->json('fields');
            $table->unique(['workspace_id', 'code']);
        });
        Schema::create('catalog_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('catalog_id')->constrained()->cascadeOnDelete();
            $table->string('code', 120);
            $table->json('names');
            $table->string('icon')->nullable();
            $table->json('attributes');
            $table->softDeletes();
            $table->unique(['catalog_id', 'code']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('catalog_entries');
        Schema::dropIfExists('catalogs');
    }
};
