<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $this->transfer(true);
        Schema::create('tag_links', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tag_id')->constrained()->cascadeOnDelete();
            $table->foreignId('article_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 12);
            $table->string('block_id')->default('');
            $table->integer('position')->default(0);
            $table->text('excerpt')->nullable();
            $table->text('prefix')->nullable();
            $table->text('suffix')->nullable();
            $table->boolean('orphan')->default(false);
            $table->index(['article_id', 'kind']);
            $table->index('tag_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tag_links');
        $this->transfer(false);
    }

    // Copy both tables before dropping either. Keep IDs stable, including on rollback.
    private function transfer(bool $up): void
    {
        [$source, $pivot, $sourceKey, $target, $links, $targetKey] = $up
            ? ['task_tags', 'task_task_tag', 'task_tag_id', 'tags', 'tag_task', 'tag_id']
            : ['tags', 'tag_task', 'tag_id', 'task_tags', 'task_task_tag', 'task_tag_id'];
        Schema::create($target, function (Blueprint $table) use ($up) {
            $table->id();
            $table->foreignId('user_id')->nullable($up)->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('color');
            $table->timestamps();
            $table->unique(['user_id', 'name']);
            if ($up) {
                $table->string('icon')->default('Tag');
                $table->foreignId('workspace_id')->nullable()->constrained()->cascadeOnDelete();
                $table->unique(['workspace_id', 'name']);
                $table->string('global_name')->nullable()->unique();
            }
        });
        Schema::create($links, function (Blueprint $table) use ($target, $targetKey) {
            $table->foreignId('task_id')->constrained()->cascadeOnDelete();
            $table->foreignId($targetKey)->constrained($target)->cascadeOnDelete();
            $table->primary(['task_id', $targetKey]);
        });
        $fields = ['id', 'user_id', 'name', 'color', 'created_at', 'updated_at'];
        $personal = DB::table($source)->whereNotNull('user_id');
        DB::table($target)->insertUsing($fields, (clone $personal)->select($fields));
        DB::table($links)->insertUsing(['task_id', $targetKey], DB::table($pivot)->select(['task_id', $sourceKey]));
        if ($personal->count() !== DB::table($target)->count() || DB::table($pivot)->count() !== DB::table($links)->count()) {
            throw new RuntimeException('Die Tag-Übernahme ist unvollständig.');
        }
        if (DB::getDriverName() === 'pgsql') {
            DB::statement("SELECT setval(pg_get_serial_sequence('$target', 'id'), COALESCE(MAX(id),0)+1, false) FROM $target");
        }
        Schema::drop($pivot);
        Schema::drop($source);
    }
};
