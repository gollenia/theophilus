<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->text('openai_api_key')->nullable();
        });
        Schema::table('audio_transcriptions', function (Blueprint $table): void {
            $table->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('audio_transcriptions', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('requested_by');
        });
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('openai_api_key');
        });
    }
};
