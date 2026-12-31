<?php

use App\Events\SidebarChanged;
use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use App\Services\SidebarData;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->workspace = Workspace::factory()->create(['name' => 'One', 'slug' => 'one']);
    $this->viewer = User::factory()->create();
    $this->workspace->members()->attach($this->viewer, ['role' => 'viewer']);
    $this->article = Article::query()->forceCreate(['workspace_id' => $this->workspace->id, 'title' => 'Ziel']);
    $this->article->document()->create(['content' => []]);
    $this->node = $this->workspace->navigationNodes()->create(['navigable_type' => Article::class, 'navigable_id' => $this->article->id, 'position' => 0]);
    $this->actingAs($this->viewer);
    $this->headersForInertia = ['X-Inertia' => 'true', 'X-Inertia-Version' => app(HandleInertiaRequests::class)->version(Request::create('/')) ?? ''];
    $this->sidebarUrl = route('sidebar', ['workspace' => $this->workspace->id, 'article' => $this->article->id]);
});

test('sidebar refresh avoids document visits, formulas and unchanged navigation', function () {
    $revision = $this->getJson($this->sidebarUrl)->assertOk()->assertJsonPath('props.articles.0.title', 'Ziel')->json('props.treeRevision');
    DB::enableQueryLog();
    DB::flushQueryLog();
    $response = $this->getJson($this->sidebarUrl.'&revision='.$revision)->assertOk()->assertJsonMissingPath('props.articles')->assertJsonPath('props.canEditDocument', false);
    $sql = implode(' ', array_column(DB::getQueryLog(), 'query'));
    expect($sql)->not->toContain('navigation_nodes', 'article_documents', 'article_visits', 'property_values');
    expect(substr_count($sql, 'inbox_items'))->toBe(1);
    DB::disableQueryLog();
    $this->getJson($this->sidebarUrl.'&revision='.$revision, ['If-None-Match' => $response->headers->get('ETag')])->assertStatus(304);
    $this->article->update(['title' => 'Neu']);
    $this->getJson($this->sidebarUrl.'&revision='.$revision)->assertOk()->assertJsonPath('props.articles.0.title', 'Neu');
});

test('navigation once keys are scoped to workspace and revision', function () {
    $url = route('articles.show', [$this->workspace, $this->article]);
    $page = $this->withHeaders($this->headersForInertia)->get($url)->assertOk()->assertJsonPath('props.articles.0.title', 'Ziel');
    $key = array_key_first($page->json('onceProps'));
    DB::enableQueryLog();
    DB::flushQueryLog();
    $this->withHeader('X-Inertia-Except-Once-Props', $key)->get(route('workspaces.show', $this->workspace))->assertOk()->assertJsonMissingPath('props.articles');
    expect(implode(' ', array_column(DB::getQueryLog(), 'query')))->not->toContain('navigation_nodes');
    DB::disableQueryLog();
    $other = Workspace::factory()->create(['name' => 'Two', 'slug' => 'two']);
    $other->members()->attach($this->viewer, ['role' => 'editor']);
    $this->get(route('workspaces.show', $other))->assertOk()->assertJsonPath('props.articles', []);
    $this->article->update(['title' => 'Umbenannt']);
    $this->get($url)->assertOk()->assertJsonPath('props.articles.0.title', 'Umbenannt');
});

test('sidebar checks current roles and drops access when membership ends', function () {
    $this->getJson($this->sidebarUrl)->assertOk()->assertJsonPath('props.canEditDocument', false);
    $this->workspace->members()->updateExistingPivot($this->viewer->id, ['role' => 'editor']);
    $this->getJson($this->sidebarUrl)->assertOk()->assertJsonPath('props.canEditDocument', true);
    $this->workspace->members()->detach($this->viewer->id);
    $this->getJson($this->sidebarUrl)->assertForbidden();
    $this->getJson(route('sidebar', ['workspace' => $this->workspace->id]))->assertForbidden();
});

test('sidebar events carry no document data and target the recipient', function () {
    $event = new SidebarChanged($this->viewer->id);
    expect($event->broadcastOn()[0]->name)->toBe('private-App.Models.User.'.$this->viewer->id)
        ->and($event->broadcastWith())->toBe([]);
    Event::fake([SidebarChanged::class]);
    $this->post(route('articles.favorites.store', [$this->workspace, $this->article]))->assertRedirect();
    Event::assertDispatched(SidebarChanged::class);
});

test('view label refresh never queries entries or computes formulas', function () {
    $collection = $this->workspace->collections()->create(['name' => 'One']);
    $collection->views()->forceCreate(['name' => 'Renamed', 'workspace_id' => $this->workspace->id, 'presentation_type' => 'table', 'query_definition' => [], 'settings' => []]);
    DB::enableQueryLog();
    DB::flushQueryLog();
    $this->withHeaders($this->headersForInertia + ['X-Inertia-Partial-Component' => 'collections/show', 'X-Inertia-Partial-Data' => 'viewNames'])
        ->get(route('collections.show', [$this->workspace, $collection]))
        ->assertOk()->assertJsonPath('props.viewNames.table', 'Renamed')->assertJsonMissingPath('props.entries');
    expect(implode(' ', array_column(DB::getQueryLog(), 'query')))->not->toContain('property_values', 'navigation_nodes', 'formulas');
    DB::disableQueryLog();
});

test('sidebar reads mixed navigation in one query and keeps public ids, order and scope', function () {
    $collection = $this->workspace->collections()->create(['name' => 'Liste', 'default_template_id' => $this->article->id]);
    $this->workspace->navigationNodes()->create(['navigable_type' => $collection::class, 'navigable_id' => $collection->id, 'position' => 1, 'parent_id' => $this->node->id]);
    $other = Workspace::factory()->create(['name' => 'Two', 'slug' => 'two']);
    $foreign = Article::factory()->for($other)->create(['title' => 'Private']);
    $this->workspace->navigationNodes()->create(['navigable_type' => Article::class, 'navigable_id' => $foreign->id, 'position' => 2]);
    $child = Article::factory()->for($this->workspace)->create(['title' => 'First']);
    $this->workspace->navigationNodes()->create(['navigable_type' => Article::class, 'navigable_id' => $child->id, 'position' => 0, 'parent_id' => $this->node->id]);

    DB::flushQueryLog();
    DB::enableQueryLog();
    $tree = $this->workspace->navigationTree();
    DB::disableQueryLog();
    expect(DB::getQueryLog())->toHaveCount(1)
        ->and($tree)->toHaveCount(1)
        ->and($tree[0]['public_id'])->toBe($this->article->public_id)
        ->and(array_column($tree[0]['children'], 'title'))->toBe(['First', 'Liste'])
        ->and($tree[0]['children'][1])->toMatchArray(['type' => 'collection', 'default_template_id' => $this->article->id, 'public_id' => null]);
});

test('sidebar resolves accepted article shares in one query without templates or deleted items', function () {
    $inviter = User::factory()->create();
    $template = Article::factory()->for($this->workspace)->create(['title' => 'Template', 'is_template' => true]);
    $deleted = Article::factory()->for($this->workspace)->create(['title' => 'Deleted']);
    $pending = Article::factory()->for($this->workspace)->create(['title' => 'Pending']);
    foreach ([$this->article, $template, $deleted, $pending] as $article) {
        $article->shares()->forceCreate(['recipient_user_id' => $this->viewer->id, 'recipient_email' => $this->viewer->email, 'invited_by' => $inviter->id, 'permission' => 'edit', 'accepted_at' => $article === $pending ? null : now(), 'token_hash' => hash('sha256', (string) $article->id), 'show_properties' => true]);
    }
    $deleted->delete();
    $request = Request::create('/sidebar');
    $request->setUserResolver(fn () => $this->viewer);
    $props = app(SidebarData::class)->props($request, $this->workspace);
    DB::flushQueryLog();
    DB::enableQueryLog();
    $shares = $props['sharedArticles']();
    DB::disableQueryLog();
    expect(DB::getQueryLog())->toHaveCount(1)
        ->and($shares)->toHaveCount(1)
        ->and($shares[0])->toMatchArray(['id' => $this->article->id, 'inviter' => $inviter->name, 'permission' => 'edit', 'show_properties' => true, 'workspace' => ['name' => 'One', 'slug' => 'one']]);
});
