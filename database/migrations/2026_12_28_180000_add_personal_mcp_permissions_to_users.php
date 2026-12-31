<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->boolean('mcp_tasks_read')->default(false);
            $table->boolean('mcp_tasks_create')->default(false);
            $table->boolean('mcp_ideas_read')->default(false);
            $table->boolean('mcp_ideas_create')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['mcp_tasks_read', 'mcp_tasks_create', 'mcp_ideas_read', 'mcp_ideas_create']));
    }
};
