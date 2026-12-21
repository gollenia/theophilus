<?php

use App\Models\Article;
use App\Models\NavigationNode;
use App\Models\User;
use App\Models\Workspace;

test('shows direct child pages in tree order with their summaries and cover state', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $parent = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Elternseite']);
    $first = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Erste', 'icon' => 'BookOpen', 'icon_type' => 'lucide', 'summary' => 'Kurz', 'cover_image_path' => 'covers/test.jpg']);
    $first->forceFill(['cover_focus_x' => 20, 'cover_focus_y' => 80])->save();
    $second = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Zweite', 'icon' => '📖', 'icon_type' => 'emoji']);
    $grandchild = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Enkel']);
    $root = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $parent->id]);
    $secondNode = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $second->id, 'parent_id' => $root->id, 'position' => 2]);
    NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $first->id, 'parent_id' => $root->id, 'position' => 1]);
    NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $grandchild->id, 'parent_id' => $secondNode->id]);

    foreach (['articles.show', 'articles.print'] as $route) {
        $this->actingAs($user)->get(route($route, [$workspace, $parent]))->assertOk()->assertInertia(fn ($page) => $page
            ->has('childArticles', 2)
            ->where('childArticles.0.id', $first->id)
            ->where('childArticles.0.icon', 'BookOpen')
            ->where('childArticles.0.icon_type', 'lucide')
            ->where('childArticles.0.summary', 'Kurz')
            ->where('childArticles.0.has_cover', true)
            ->where('childArticles.0.cover_focus_x', 20)
            ->where('childArticles.0.cover_focus_y', 80)
            ->where('childArticles.1.id', $second->id)
            ->where('childArticles.1.icon', '📖')
            ->where('childArticles.1.icon_type', 'emoji')
            ->where('childArticles.1.has_cover', false));
    }
});

test('a shared parent only exposes child pages separately shared with the recipient', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $owner = User::factory()->create();
    $guest = User::factory()->create();
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $parent = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Elternseite']);
    $visible = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Freigegeben']);
    $hidden = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Privat']);
    $root = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $parent->id]);
    foreach ([$visible, $hidden] as $child) {
        NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $child->id, 'parent_id' => $root->id]);
    }
    foreach ([$parent, $visible] as $shared) {
        $shared->shares()->forceCreate(['invited_by' => $owner->id, 'recipient_user_id' => $guest->id, 'recipient_email' => $guest->email, 'permission' => 'view', 'token_hash' => hash('sha256', (string) $shared->id), 'accepted_at' => now()]);
    }

    $this->actingAs($guest)->get(route('articles.show', [$workspace, $parent]))->assertOk()->assertInertia(fn ($page) => $page
        ->has('childArticles', 1)->where('childArticles.0.id', $visible->id));

    $this->getJson(route('articles.child-pages.index', [$workspace, $parent]))->assertOk()
        ->assertJsonCount(1, 'children')->assertJsonPath('children.0.id', $visible->id);
    $this->getJson(route('articles.child-pages.index', [$workspace, $hidden]))->assertForbidden();
});

test('child page requests use the selected parent and enforce workspace access', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $other = Workspace::factory()->create(['name' => 'Andere', 'slug' => 'andere']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $parent = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Ausgangsseite']);
    $first = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Erste']);
    $second = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Zweite']);
    $foreign = Article::factory()->create(['workspace_id' => $other->id, 'title' => 'Fremd']);
    $root = NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $parent->id]);
    NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $second->id, 'parent_id' => $root->id, 'position' => 2]);
    NavigationNode::query()->forceCreate(['workspace_id' => $workspace->id, 'navigable_type' => Article::class, 'navigable_id' => $first->id, 'parent_id' => $root->id, 'position' => 1]);

    $this->getJson(route('articles.child-pages.index', [$workspace, $parent]))->assertUnauthorized();
    $this->actingAs($user)->getJson(route('articles.child-pages.index', [$workspace, $parent]))->assertOk()
        ->assertJsonCount(2, 'children')->assertJsonPath('children.0.id', $first->id)->assertJsonPath('children.1.id', $second->id);
    $this->getJson(route('articles.child-pages.index', [$workspace, $foreign]))->assertNotFound();
    $this->getJson(route('articles.child-pages.index', [$other, $foreign]))->assertForbidden();
});

test('editors can save and clear a summary while viewers cannot', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Seite']);
    $url = route('articles.update', [$workspace, $article]);

    $this->actingAs($viewer)->patchJson($url, ['summary' => 'Verboten'])->assertForbidden();
    $this->actingAs($editor)->patchJson($url, ['summary' => str_repeat('a', 2001)])->assertUnprocessable();
    $this->patchJson($url, ['summary' => 'Kurzfassung'])->assertOk()->assertJsonPath('summary', 'Kurzfassung');
    expect($article->fresh()->summary)->toBe('Kurzfassung');
    $this->patchJson($url, ['summary' => null])->assertOk()->assertJsonPath('summary', null);
    expect($article->fresh()->summary)->toBeNull();
});

test('stores dynamic blocks as document content without making them embeddable', function (array $settings) {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Seite']);
    $article->document()->create(['content' => [], 'content_version' => 1]);
    $content = [['id' => 'cards', ...$settings, 'children' => [['text' => '']]]];

    $this->actingAs($editor)->patchJson(route('articles.update', [$workspace, $article]), ['content' => $content, 'content_version' => 1])->assertOk();
    expect($article->document->fresh()->content)->toBe($content);
    $this->getJson(route('articles.blocks.show', [$workspace, $article, 'cards']))->assertNotFound();
})->with([
    'child pages' => [['type' => 'child_pages', 'sourceArticleId' => 123]],
    'project' => [['type' => 'project_block', 'projectId' => 123, 'view' => 'gantt']],
]);
