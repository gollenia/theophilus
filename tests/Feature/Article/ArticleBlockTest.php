<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;

function blockFixture(): array
{
    $editor = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Workspace', 'slug' => 'blocks']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Quelle']);
    $article->document()->create(['content' => [
        ['id' => 'block-1', 'type' => 'p', 'children' => [['text' => 'Original']]],
        ['id' => 'embed-1', 'type' => 'block_embed', 'url' => '/other', 'children' => [['text' => '']]],
    ]]);

    return [$editor, $workspace, $article];
}

test('loads the current source block for a reader', function () {
    [$editor, $workspace, $article] = blockFixture();
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);

    $this->actingAs($viewer)->getJson(route('articles.blocks.show', [$workspace, $article, 'block-1']))
        ->assertOk()->assertJsonPath('title', 'Quelle')->assertJsonPath('block.children.0.text', 'Original');

    $article->document->update(['content' => [['id' => 'block-1', 'type' => 'p', 'children' => [['text' => 'Aktualisiert']]]]]);
    $this->getJson(route('articles.blocks.show', [$workspace, $article, 'block-1']))
        ->assertOk()->assertJsonPath('block.children.0.text', 'Aktualisiert');
});

test('does not expose missing blocks or recursively resolve embedded blocks', function () {
    [$editor, $workspace, $article] = blockFixture();

    $this->actingAs($editor)->getJson(route('articles.blocks.show', [$workspace, $article, 'missing']))->assertNotFound();
    $this->getJson(route('articles.blocks.show', [$workspace, $article, 'embed-1']))->assertNotFound();
});

test('stores a block reference in document content without copying source content', function () {
    [$editor, $workspace, $article] = blockFixture();
    $target = Article::factory()->for($workspace)->create(['title' => 'Ziel']);
    $target->document()->create(['content' => []]);
    $url = route('public-articles.show', $article->public_id).'#b=block-1';
    $content = [['type' => 'block_embed', 'url' => $url, 'children' => [['text' => '']]]];

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $target]), [
        'content' => $content,
        'content_version' => 1,
    ])->assertOk();

    expect($target->document->fresh()->content)->toBe($content);
});

test('does not expose blocks to unauthorized users or through another workspace', function () {
    [$editor, $workspace, $article] = blockFixture();
    $other = User::factory()->create();
    $otherWorkspace = Workspace::query()->create(['name' => 'Other', 'slug' => 'other']);
    $otherWorkspace->members()->attach($other, ['role' => 'editor']);

    $this->actingAs($other)->getJson(route('articles.blocks.show', [$workspace, $article, 'block-1']))->assertForbidden();
    $this->getJson(route('articles.blocks.show', [$otherWorkspace, $article, 'block-1']))->assertNotFound();
    $this->post('/logout');
    $this->getJson(route('articles.blocks.show', [$workspace, $article, 'block-1']))->assertUnauthorized();
});

test('stores the chosen block reference design without copying its source', function (string $design) {
    [$editor, $workspace, $source] = blockFixture();
    $target = Article::factory()->for($workspace)->create(['title' => 'Ziel']);
    $target->document()->create(['content' => []]);
    $url = route('public-articles.show', $source->public_id).'#b=block-1';
    $content = [['type' => 'block_embed', 'url' => $url, 'referenceDesign' => $design, 'children' => [['text' => '']]]];

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $target]), ['content' => $content, 'content_version' => 1])->assertOk();

    expect($target->document->fresh()->content)->toBe($content);
})->with(['link', 'seamless', 'accordion']);
