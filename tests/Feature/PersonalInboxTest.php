<?php

use App\Models\InboxItem;
use App\Models\User;

test('personal inbox items are visible only to their recipient', function () {
    $recipient = User::factory()->create();
    $other = User::factory()->create();
    $item = InboxItem::factory()->create([
        'recipient_id' => $recipient->id,
        'workspace_id' => null,
        'type' => 'personal_notification',
        'title' => 'Persönliche Nachricht',
    ]);

    $this->actingAs($recipient)->get(route('inbox.index', ['item' => $item->id]))
        ->assertOk()->assertInertia(fn ($page) => $page
        ->where('selected.title', 'Persönliche Nachricht')
        ->where('selected.available', true)
        ->where('selected.workspace', null)
        ->where('inboxUnreadCount', 1));

    $this->actingAs($other)->get(route('inbox.index', ['item' => $item->id]))->assertNotFound();
    $this->post(route('inbox.open', $item))->assertNotFound();
    $this->delete(route('inbox.destroy', $item))->assertNotFound();
    $this->post(route('inbox.approve', $item))->assertNotFound();
    $this->get(route('inbox.index'))->assertInertia(fn ($page) => $page->has('items', 0)->where('inboxUnreadCount', 0));
});

test('workspace notification types do not become available without a workspace', function () {
    $user = User::factory()->create();
    $item = InboxItem::factory()->create([
        'recipient_id' => $user->id,
        'workspace_id' => null,
        'type' => 'workspace_shared',
        'title' => 'Nicht verfügbar',
    ]);

    $this->actingAs($user)->get(route('inbox.index', ['item' => $item->id]))
        ->assertInertia(fn ($page) => $page->where('selected.available', false)->where('selected.title', null));
});
