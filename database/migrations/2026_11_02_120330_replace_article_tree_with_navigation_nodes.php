<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (DB::table('collection_article')
            ->select('article_id')
            ->groupBy('article_id')
            ->havingRaw('count(*) > 1')
            ->exists()) {
            throw new RuntimeException('Ein Artikel kann nicht mehreren Collections zugeordnet sein. Bereinige collection_article vor der Migration.');
        }

        Schema::create('navigation_nodes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
            $table->foreignId('parent_id')->nullable()->constrained('navigation_nodes')->nullOnDelete();
            $table->morphs('navigable');
            $table->unsignedBigInteger('position')->default(0);
            $table->timestamps();

            $table->unique(['navigable_type', 'navigable_id']);
            $table->index(['workspace_id', 'parent_id', 'position']);
        });

        Schema::table('collections', function (Blueprint $table) {
            $table->string('icon_type', 16)->nullable()->after('icon');
            $table->string('icon_path')->nullable()->after('icon_type');
        });

        Schema::table('articles', function (Blueprint $table) {
            $table->foreignId('collection_id')->nullable()->after('workspace_id')->constrained()->restrictOnDelete();
        });

        DB::table('collection_article')->orderBy('id')->each(function (object $membership): void {
            DB::table('articles')->where('id', $membership->article_id)->update(['collection_id' => $membership->collection_id]);
        });

        $articleNodeIds = [];
        DB::table('articles')->whereNull('collection_id')->orderBy('id')->each(function (object $article) use (&$articleNodeIds): void {
            $articleNodeIds[$article->id] = DB::table('navigation_nodes')->insertGetId([
                'workspace_id' => $article->workspace_id,
                'navigable_type' => 'App\\Models\\Article',
                'navigable_id' => $article->id,
                'position' => $article->position,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        });

        DB::table('articles')->whereNull('collection_id')->whereNotNull('parent_id')->orderBy('id')->each(function (object $article) use ($articleNodeIds): void {
            if (isset($articleNodeIds[$article->parent_id])) {
                DB::table('navigation_nodes')->where('id', $articleNodeIds[$article->id])->update(['parent_id' => $articleNodeIds[$article->parent_id]]);
            }
        });

        DB::table('collections')->orderBy('id')->each(function (object $collection): void {
            DB::table('navigation_nodes')->insert([
                'workspace_id' => $collection->workspace_id,
                'navigable_type' => 'App\\Models\\Collection',
                'navigable_id' => $collection->id,
                'position' => $collection->id,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        });

        Schema::dropIfExists('collection_article');

        Schema::table('articles', function (Blueprint $table) {
            $table->dropForeign(['parent_id']);
            $table->dropIndex(['workspace_id', 'parent_id', 'position']);
            $table->dropColumn(['parent_id', 'position']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        throw new RuntimeException('Diese Migration kann nicht sicher zurückgerollt werden.');
    }
};
