<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('workspaces', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('icon')->nullable();
            $table->timestamps();
        });

        Schema::create('workspace_user', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('role')->default('viewer');
            $table->timestamps();

            $table->unique(['workspace_id', 'user_id'], 'workspace_user_workspace_user_unique');
        });

        Schema::create('collections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('icon')->nullable();
            $table->timestamp('archived_at')->nullable();
            $table->timestamps();

            $table->index(['workspace_id', 'archived_at']);
        });

        Schema::create('articles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
            $table->foreignId('parent_id')->nullable()->constrained('articles')->nullOnDelete();
            $table->string('title');
            $table->string('slug')->nullable();
            $table->string('icon')->nullable();
            $table->unsignedBigInteger('position')->default(0);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['workspace_id', 'slug'], 'articles_workspace_slug_unique');
            $table->index(['workspace_id', 'parent_id', 'position']);
        });

        Schema::create('article_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('article_id')->constrained()->cascadeOnDelete();
            $table->string('format')->default('plate');
            $table->unsignedInteger('schema_version')->default(1);
            $table->json('content');
            $table->unsignedBigInteger('content_version')->default(1);
            $table->timestamps();

            $table->unique('article_id');
        });

        Schema::create('collection_article', function (Blueprint $table) {
            $table->id();
            $table->foreignId('collection_id')->constrained()->cascadeOnDelete();
            $table->foreignId('article_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('position')->default(0);
            $table->timestamps();

            $table->unique(['collection_id', 'article_id'], 'collection_article_collection_article_unique');
            $table->index(['collection_id', 'position']);
        });

        Schema::create('properties', function (Blueprint $table) {
            $table->id();
            $table->foreignId('collection_id')->constrained()->cascadeOnDelete();
            $table->string('key');
            $table->string('name');
            $table->string('type');
            $table->json('configuration')->nullable();
            $table->unsignedBigInteger('position')->default(0);
            $table->boolean('is_required')->default(false);
            $table->timestamps();

            $table->unique(['collection_id', 'key'], 'properties_collection_key_unique');
            $table->index(['collection_id', 'position']);
        });

        Schema::create('property_options', function (Blueprint $table) {
            $table->id();
            $table->foreignId('property_id')->constrained()->cascadeOnDelete();
            $table->string('value');
            $table->string('label');
            $table->string('color')->nullable();
            $table->unsignedBigInteger('position')->default(0);
            $table->boolean('is_archived')->default(false);
            $table->timestamps();

            $table->unique(['property_id', 'value'], 'property_options_property_value_unique');
            $table->index(['property_id', 'position']);
        });

        Schema::create('property_values', function (Blueprint $table) {
            $table->id();
            $table->foreignId('article_id')->constrained()->cascadeOnDelete();
            $table->foreignId('property_id')->constrained()->cascadeOnDelete();
            $table->text('value_text')->nullable();
            $table->decimal('value_number', 20, 6)->nullable();
            $table->boolean('value_boolean')->nullable();
            $table->date('value_date')->nullable();
            $table->dateTime('value_datetime')->nullable();
            $table->timestamps();

            $table->unique(['article_id', 'property_id'], 'property_values_article_property_unique');
            $table->index(['property_id', 'value_number']);
            $table->index(['property_id', 'value_date']);
            $table->index(['property_id', 'value_datetime']);
        });

        Schema::create('property_value_options', function (Blueprint $table) {
            $table->id();
            $table->foreignId('property_value_id')->constrained()->cascadeOnDelete();
            $table->foreignId('property_option_id')->constrained()->cascadeOnDelete();

            $table->unique(['property_value_id', 'property_option_id'], 'property_value_options_value_option_unique');
        });

        Schema::create('property_formulas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('property_id')->constrained()->cascadeOnDelete();
            $table->longText('expression');
            $table->string('result_type');
            $table->unsignedInteger('expression_version')->default(1);
            $table->timestamps();

            $table->unique('property_id');
        });

        Schema::create('property_dependencies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('property_id')->constrained()->cascadeOnDelete();
            $table->foreignId('depends_on_property_id')->constrained('properties')->cascadeOnDelete();
            $table->string('dependency_kind');
            $table->timestamps();

            $table->unique(['property_id', 'depends_on_property_id', 'dependency_kind'], 'property_dependencies_unique');
        });

        Schema::create('article_relations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('source_article_id')->constrained('articles')->cascadeOnDelete();
            $table->foreignId('target_article_id')->constrained('articles')->cascadeOnDelete();
            $table->foreignId('property_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('position')->default(0);
            $table->json('metadata')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['source_article_id', 'target_article_id', 'property_id'], 'article_relations_source_target_property_unique');
            $table->index(['target_article_id', 'property_id']);
        });

        Schema::create('property_rollups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('property_id')->constrained()->cascadeOnDelete();
            $table->foreignId('relation_property_id')->constrained('properties')->cascadeOnDelete();
            $table->foreignId('target_property_id')->constrained('properties')->cascadeOnDelete();
            $table->string('aggregation');
            $table->json('filter_definition')->nullable();
            $table->timestamps();

            $table->unique('property_id');
        });

        Schema::create('article_links', function (Blueprint $table) {
            $table->id();
            $table->foreignId('source_article_id')->constrained('articles')->cascadeOnDelete();
            $table->foreignId('target_article_id')->constrained('articles')->cascadeOnDelete();
            $table->string('source_block_id')->nullable();
            $table->string('target_block_id')->nullable();
            $table->string('kind')->default('mention');
            $table->string('label_override')->nullable();
            $table->timestamps();

            $table->index(['source_article_id', 'source_block_id']);
            $table->index(['target_article_id', 'target_block_id']);
        });

        Schema::create('article_search_segments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('article_id')->constrained()->cascadeOnDelete();
            $table->string('block_id')->nullable();
            $table->text('heading_path')->nullable();
            $table->longText('plain_text');
            $table->timestamp('indexed_at');
            $table->timestamps();

            $table->index(['article_id', 'block_id']);
        });

        Schema::create('views', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained()->cascadeOnDelete();
            $table->foreignId('collection_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('presentation_type');
            $table->json('query_definition')->nullable();
            $table->json('settings')->nullable();
            $table->timestamp('archived_at')->nullable();
            $table->timestamps();

            $table->index(['workspace_id', 'collection_id', 'archived_at']);
        });

        Schema::create('view_columns', function (Blueprint $table) {
            $table->id();
            $table->foreignId('view_id')->constrained()->cascadeOnDelete();
            $table->foreignId('property_id')->nullable()->constrained()->nullOnDelete();
            $table->string('field')->nullable();
            $table->unsignedBigInteger('position')->default(0);
            $table->unsignedInteger('width')->nullable();
            $table->json('settings')->nullable();
            $table->timestamps();

            $table->index(['view_id', 'position']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('view_columns');
        Schema::dropIfExists('views');
        Schema::dropIfExists('article_search_segments');
        Schema::dropIfExists('article_links');
        Schema::dropIfExists('property_rollups');
        Schema::dropIfExists('article_relations');
        Schema::dropIfExists('property_dependencies');
        Schema::dropIfExists('property_formulas');
        Schema::dropIfExists('property_value_options');
        Schema::dropIfExists('property_values');
        Schema::dropIfExists('property_options');
        Schema::dropIfExists('properties');
        Schema::dropIfExists('collection_article');
        Schema::dropIfExists('article_documents');
        Schema::dropIfExists('articles');
        Schema::dropIfExists('collections');
        Schema::dropIfExists('workspace_user');
        Schema::dropIfExists('workspaces');
    }
};
