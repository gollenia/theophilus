<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->recipient = User::factory()->create();
    $this->workspace = Workspace::factory()->create(['name' => 'Gemeinsam', 'slug' => 'gemeinsam']);
    $this->workspace->members()->attach($this->owner, ['role' => 'owner']);
    $this->article = Article::factory()->for($this->workspace)->create(['title' => 'Inhalt']);
});

test('workspace sharing grants access and allows changing and revoking it', function () {
    $this->actingAs($this->owner)->postJson(route('workspaces.members.store', $this->workspace), ['user_id' => $this->recipient->id, 'role' => 'viewer'])->assertOk();
    $this->actingAs($this->recipient)->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->has('sharedWorkspaces', 1)->where('sharedWorkspaces.0.id', $this->workspace->id));
    $this->get(route('articles.show', [$this->workspace, $this->article]))->assertOk()->assertInertia(fn ($page) => $page->where('canEditDocument', false));
    $this->actingAs($this->owner)->patchJson(route('workspaces.members.update', [$this->workspace, $this->recipient]), ['role' => 'editor'])->assertOk();
    $this->actingAs($this->recipient)->patchJson(route('articles.update', [$this->workspace, $this->article]), ['title' => 'Geändert'])->assertOk();
    $this->actingAs($this->owner)->deleteJson(route('workspaces.members.destroy', [$this->workspace, $this->recipient]))->assertOk();
    $this->actingAs($this->recipient)->get(route('workspaces.show', $this->workspace))->assertForbidden();
    $this->get(route('workspaces.index'))->assertInertia(fn ($page) => $page->has('sharedWorkspaces', 0));
});

test('only owners can manage membership and owners cannot be removed or demoted', function () {
    $this->workspace->members()->attach($this->recipient, ['role' => 'editor']);
    $this->actingAs($this->recipient)->getJson(route('workspaces.members.index', $this->workspace))->assertForbidden();
    $this->postJson(route('workspaces.members.store', $this->workspace), ['user_id' => $this->recipient->id, 'role' => 'viewer'])->assertForbidden();
    $this->actingAs($this->owner)->deleteJson(route('workspaces.members.destroy', [$this->workspace, $this->owner]))->assertForbidden();
    $this->patchJson(route('workspaces.members.update', [$this->workspace, $this->owner]), ['role' => 'viewer'])->assertForbidden();
    $this->postJson(route('workspaces.members.store', $this->workspace), ['user_id' => $this->recipient->id, 'role' => 'viewer'])->assertUnprocessable();
    $this->postJson(route('workspaces.members.store', $this->workspace), ['user_id' => $this->owner->id, 'role' => 'owner'])->assertUnprocessable();
    expect($this->workspace->members()->whereKey($this->owner->id)->first()->pivot->role)->toBe('owner');
});

test('rejects inactive users and cannot change members of another workspace', function () {
    $inactive = User::factory()->create();
    $inactive->forceFill(['is_active' => false])->save();
    $this->actingAs($this->owner)->postJson(route('workspaces.members.store', $this->workspace), ['user_id' => $inactive->id, 'role' => 'viewer'])->assertUnprocessable();
    $this->patchJson(route('workspaces.members.update', [$this->workspace, $this->recipient]), ['role' => 'editor'])->assertNotFound();
    $this->deleteJson(route('workspaces.members.destroy', [$this->workspace, $this->recipient]))->assertNotFound();
});
