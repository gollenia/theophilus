<?php

use App\Events\InboxItemCreated;
use App\Models\Article;
use App\Models\InboxItem;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\Event;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->recipient = User::factory()->create();
    $this->workspace = Workspace::query()->create(['name' => 'Gemeinsam', 'slug' => 'inbox-gemeinsam']);
    $this->workspace->members()->attach($this->owner, ['role' => 'owner']);
    $this->article = Article::query()->forceCreate(['workspace_id' => $this->workspace->id, 'title' => 'Privat']);
    $this->article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Original']]]], 'content_version' => 1]);
});

test('document and workspace shares produce personal inbox items without duplicates', function () {
    $this->actingAs($this->owner)->postJson(route('articles.shares.store', [$this->workspace, $this->article]), ['user_id' => $this->recipient->id, 'permission' => 'view'])->assertOk();
    $this->postJson(route('articles.shares.store', [$this->workspace, $this->article]), ['user_id' => $this->recipient->id, 'permission' => 'edit'])->assertOk();
    $this->postJson(route('workspaces.members.store', $this->workspace), ['user_id' => $this->recipient->id, 'role' => 'viewer'])->assertOk();
    $this->actingAs($this->recipient)->get(route('inbox.index'))->assertInertia(fn ($page) => $page->has('items', 2)->where('inboxUnreadCount', 2));
    $articleItem = InboxItem::query()->where('recipient_id', $this->recipient->id)->where('type', 'article_shared')->sole();
    $this->post(route('inbox.open', $articleItem))->assertRedirect(route('inbox.index', ['item' => $articleItem->id]));
    $this->get(route('inbox.index', ['item' => $articleItem->id]))->assertInertia(fn ($page) => $page->where('selected.title', 'Privat')->where('selected.actor', $this->owner->name)->where('inboxUnreadCount', 1));
    $this->delete(route('inbox.destroy', $articleItem))->assertRedirect();
    expect($this->article->shares()->count())->toBe(1);
    $this->get(route('articles.show', [$this->workspace, $this->article]))->assertOk();
});

test('new inbox items broadcast only their id on the recipient private channel', function () {
    Event::fake([InboxItemCreated::class]);

    $item = InboxItem::factory()->create(['recipient_id' => $this->recipient->id, 'workspace_id' => $this->workspace->id]);

    Event::assertDispatched(InboxItemCreated::class, fn (InboxItemCreated $event) => $event->itemId === $item->id
        && $event->broadcastOn()[0]->name === 'private-App.Models.User.'.$this->recipient->id
        && get_object_vars($event) === ['itemId' => $item->id]
    );
});

test('the latest unread inbox id belongs to the current user', function () {
    $item = InboxItem::factory()->create(['recipient_id' => $this->owner->id, 'workspace_id' => $this->workspace->id]);
    InboxItem::factory()->create(['recipient_id' => $this->owner->id, 'workspace_id' => $this->workspace->id, 'read_at' => now()]);
    InboxItem::factory()->create(['recipient_id' => $this->recipient->id, 'workspace_id' => $this->workspace->id]);

    $this->actingAs($this->owner)->get(route('inbox.index'))
        ->assertInertia(fn ($page) => $page->where('inboxLatestUnreadId', $item->id));

    $item->update(['read_at' => now()]);
    $this->get(route('inbox.index'))->assertInertia(fn ($page) => $page->where('inboxLatestUnreadId', 0));
});

test('an interactive block survives inbox preview and approval', function () {
    $spec = [
        'root' => 'root', 'state' => ['value' => 5],
        'elements' => [
            'root' => ['type' => 'Stack', 'props' => (object) [], 'children' => ['slider', 'result']],
            'slider' => ['type' => 'Slider', 'props' => ['label' => 'Anzahl', 'min' => 0, 'max' => 10, 'step' => 1, 'value' => ['$bindState' => '/value']]],
            'result' => ['type' => 'Result', 'props' => ['label' => 'Das Doppelte', 'value' => ['$computed' => 'multiply', 'args' => ['value' => ['$state' => '/value'], 'factor' => 2]]]],
        ],
    ];
    $block = ['id' => 'interactive-test', 'type' => 'interactive', 'schemaVersion' => 1, 'spec' => $spec, 'children' => [['text' => '']]];
    $proposal = InboxItem::factory()->create([
        'recipient_id' => $this->owner->id, 'workspace_id' => $this->workspace->id,
        'article_id' => $this->article->id, 'type' => 'mcp_edit',
        'payload' => ['title' => 'Privat', 'base_version' => 1, 'before' => [], 'content' => [$block]],
    ]);

    $this->actingAs($this->owner)->get(route('inbox.index', ['item' => $proposal->id]))
        ->assertInertia(fn ($page) => $page->where('selected.content.0.spec.elements.slider.props.label', 'Anzahl'));
    $this->post(route('inbox.approve', $proposal))->assertRedirect();
    expect($this->article->document->fresh()->content[0]['spec']['elements']['result']['props']['value']['$computed'])->toBe('multiply');
});

test('a proposal is private and can be rejected without changing the document', function () {
    $proposal = InboxItem::factory()->create(['recipient_id' => $this->owner->id, 'workspace_id' => $this->workspace->id, 'article_id' => $this->article->id, 'type' => 'mcp_edit', 'payload' => ['title' => 'Privat', 'base_version' => 1, 'before' => [], 'content' => [['type' => 'p', 'children' => [['text' => 'Vorschlag']]]]]]);
    $this->actingAs($this->recipient)->get(route('inbox.index', ['item' => $proposal->id]))->assertNotFound();
    $this->post(route('inbox.open', $proposal))->assertNotFound();
    $this->post(route('inbox.approve', $proposal))->assertNotFound();
    $this->delete(route('inbox.destroy', $proposal))->assertNotFound();
    $this->actingAs($this->owner)->get(route('inbox.index', ['item' => $proposal->id]))->assertInertia(fn ($page) => $page->where('selected.content.0.children.0.text', 'Vorschlag'));
    $this->delete(route('inbox.destroy', $proposal))->assertRedirect();
    expect($this->article->document->fresh()->content[0]['children'][0]['text'])->toBe('Original');
});

test('approval rejects outdated document versions and preserves the proposal', function () {
    $proposal = InboxItem::factory()->create(['recipient_id' => $this->owner->id, 'workspace_id' => $this->workspace->id, 'article_id' => $this->article->id, 'type' => 'mcp_edit', 'payload' => ['title' => 'Privat', 'base_version' => 1, 'before' => [], 'content' => [['type' => 'p', 'children' => [['text' => 'Vorschlag']]]]]]);
    $this->article->document->update(['content' => [['type' => 'p', 'children' => [['text' => 'Zwischenzeitlich']]]], 'content_version' => 2]);
    $this->actingAs($this->owner)->post(route('inbox.approve', $proposal))->assertSessionHasErrors('proposal');
    expect($this->article->document->fresh()->content[0]['children'][0]['text'])->toBe('Zwischenzeitlich');
    $this->assertModelExists($proposal);
});

test('revoked access hides shared data and prevents approval', function () {
    $this->actingAs($this->owner)->postJson(route('articles.shares.store', [$this->workspace, $this->article]), ['user_id' => $this->recipient->id, 'permission' => 'edit'])->assertOk();
    $share = $this->article->shares()->sole();
    $item = InboxItem::query()->where('recipient_id', $this->recipient->id)->where('type', 'article_shared')->sole();
    $proposal = InboxItem::factory()->create(['recipient_id' => $this->recipient->id, 'workspace_id' => $this->workspace->id, 'article_id' => $this->article->id, 'type' => 'mcp_edit', 'payload' => ['title' => 'Privat', 'base_version' => 1, 'content' => []]]);
    $this->deleteJson(route('articles.shares.destroy', [$this->workspace, $this->article, $share]))->assertOk();
    $this->actingAs($this->recipient)->get(route('inbox.index', ['item' => $item->id]))->assertInertia(fn ($page) => $page->where('selected.available', false)->where('selected.title', null)->where('selected.workspace', null));
    $this->get(route('inbox.index', ['item' => $proposal->id]))->assertInertia(fn ($page) => $page->where('selected.available', false)->missing('selected.content'));
    $this->post(route('inbox.approve', $proposal))->assertForbidden();
});

test('a new document proposal cannot be approved after its parent is deleted', function () {
    $node = $this->workspace->navigationNodes()->create(['navigable_type' => Article::class, 'navigable_id' => $this->article->id, 'position' => 0]);
    $proposal = InboxItem::factory()->create(['recipient_id' => $this->owner->id, 'workspace_id' => $this->workspace->id, 'type' => 'mcp_create', 'payload' => ['title' => 'Neu', 'content' => [], 'parent_node_id' => $node->id]]);
    $this->article->delete();
    $this->actingAs($this->owner)->post(route('inbox.approve', $proposal))->assertSessionHasErrors('proposal');
    expect($this->workspace->articles()->where('title', 'Neu')->exists())->toBeFalse();
    $this->assertModelExists($proposal);
});

test('a new document can be approved while remaining in the inbox', function () {
    $proposal = InboxItem::factory()->create([
        'recipient_id' => $this->owner->id, 'workspace_id' => $this->workspace->id,
        'type' => 'mcp_create', 'payload' => ['title' => 'Neues Dokument', 'content' => [['type' => 'p', 'children' => [['text' => 'Inhalt']]]]],
    ]);

    $this->actingAs($this->owner)->post(route('inbox.approve', $proposal), ['open_after' => false])
        ->assertRedirect(route('inbox.index'));

    $article = $this->workspace->articles()->where('title', 'Neues Dokument')->sole();
    expect($article->document->content[0]['children'][0]['text'])->toBe('Inhalt');
    expect($article->navigationNode)->not->toBeNull();
    $this->assertModelMissing($proposal);
});

test('an edited document can be approved while remaining in the inbox', function () {
    $proposal = InboxItem::factory()->create([
        'recipient_id' => $this->owner->id, 'workspace_id' => $this->workspace->id, 'article_id' => $this->article->id,
        'type' => 'mcp_edit', 'payload' => ['title' => 'Privat', 'base_version' => 1, 'content' => [['type' => 'p', 'children' => [['text' => 'Aktualisiert']]]]],
    ]);

    $this->actingAs($this->owner)->post(route('inbox.approve', $proposal), ['open_after' => false])
        ->assertRedirect(route('inbox.index'));

    expect($this->article->document->fresh()->content[0]['children'][0]['text'])->toBe('Aktualisiert');
    $this->assertModelMissing($proposal);
});

test('the existing approval action opens the document by default', function () {
    $proposal = InboxItem::factory()->create([
        'recipient_id' => $this->owner->id, 'workspace_id' => $this->workspace->id, 'article_id' => $this->article->id,
        'type' => 'mcp_edit', 'payload' => ['title' => 'Privat', 'base_version' => 1, 'content' => []],
    ]);

    $this->actingAs($this->owner)->post(route('inbox.approve', $proposal))
        ->assertRedirect(route('articles.show', [$this->workspace, $this->article]));
});
