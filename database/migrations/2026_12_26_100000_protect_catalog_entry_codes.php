<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('catalog_entries', function (Blueprint $table) {
            $table->unsignedBigInteger('code_slot')->default(0);
        });

        // Preserve existing references. Only legacy duplicates get a nonzero slot.
        $duplicates = DB::table('catalog_entries')
            ->selectRaw('catalog_id, lower(code) as folded, min(id) as first_id')
            ->groupBy('catalog_id', DB::raw('lower(code)'))->havingRaw('count(*) > 1')->get();
        foreach ($duplicates as $duplicate) {
            DB::table('catalog_entries')->where('catalog_id', $duplicate->catalog_id)
                ->whereRaw('lower(code) = ?', [$duplicate->folded])->where('id', '<>', $duplicate->first_id)
                ->update(['code_slot' => DB::raw('id')]);
        }

        DB::statement('CREATE UNIQUE INDEX catalog_entries_folded_unique ON catalog_entries (catalog_id, lower(code), code_slot)');
    }

    public function down(): void
    {
        Schema::table('catalog_entries', function (Blueprint $table) {
            $table->dropIndex('catalog_entries_folded_unique');
            $table->dropColumn('code_slot');
        });
    }
};
