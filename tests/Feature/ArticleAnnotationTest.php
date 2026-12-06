<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;

test('editors can manage annotations and viewers can only read them', function () {
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Notiz']);
    $payload = ['block_id' => 'block-1', 'body' => 'Notiz', 'annotation_color' => 'yellow'];
    $id = $this->actingAs($editor)->postJson(route('articles.annotations.store', [$workspace, $article]), $payload)->assertCreated()->json('id');
    $this->actingAs($viewer)->getJson(route('articles.annotations.index', [$workspace, $article]))->assertOk()->assertJsonCount(1);
    $this->actingAs($viewer)->deleteJson(route('articles.annotations.destroy', [$workspace, $article, $id]))->assertForbidden();
    $this->actingAs($editor)->patchJson(route('articles.annotations.update', [$workspace, $article, $id]), ['body' => 'Neu', 'annotation_color' => 'blue'])->assertOk()->assertJsonPath('body', 'Neu');
    $this->actingAs($editor)->deleteJson(route('articles.annotations.destroy', [$workspace, $article, $id]))->assertNoContent();
    $this->actingAs($editor)->getJson(route('articles.annotations.index', [$workspace, $article]))->assertJsonCount(0);
});

test('all annotation colors can be created and updated while unknown colors are rejected', function () {
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Notiz']);
    $this->actingAs($editor);

    foreach (['red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose', 'neutral', 'gray'] as $color) {
        $id = $this->postJson(route('articles.annotations.store', [$workspace, $article]), ['block_id' => 'block-1', 'body' => 'Notiz', 'annotation_color' => $color])
            ->assertCreated()->assertJsonPath('annotation_color', $color)->json('id');
        $this->patchJson(route('articles.annotations.update', [$workspace, $article, $id]), ['body' => 'Neu', 'annotation_color' => $color])
            ->assertOk()->assertJsonPath('annotation_color', $color);
    }

    $this->postJson(route('articles.annotations.store', [$workspace, $article]), ['block_id' => 'block-1', 'body' => 'Notiz', 'annotation_color' => 'unknown'])
        ->assertUnprocessable()->assertJsonValidationErrors('annotation_color');
    $this->patchJson(route('articles.annotations.update', [$workspace, $article, $id]), ['body' => 'Neu', 'annotation_color' => 'unknown'])
        ->assertUnprocessable()->assertJsonValidationErrors('annotation_color');
});
