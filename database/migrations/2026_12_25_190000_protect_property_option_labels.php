<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('property_options', function (Blueprint $table) {
            $table->unsignedBigInteger('label_slot')->default(0);
        });

        // Keep existing duplicate IDs and their links intact. New labels always use slot zero.
        $duplicates = DB::table('property_options')->select('property_id', 'label')
            ->groupBy('property_id', 'label')->havingRaw('count(*) > 1')->get();
        foreach ($duplicates as $duplicate) {
            $group = DB::table('property_options')->where('property_id', $duplicate->property_id)->where('label', $duplicate->label);
            $first = (clone $group)->min('id');
            $group->where('id', '<>', $first)->update(['label_slot' => DB::raw('id')]);
        }

        Schema::table('property_options', function (Blueprint $table) {
            $table->unique(['property_id', 'label', 'label_slot'], 'property_option_label_unique');
        });
    }

    public function down(): void
    {
        Schema::table('property_options', function (Blueprint $table) {
            $table->dropUnique('property_option_label_unique');
            $table->dropColumn('label_slot');
        });
    }
};
