<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Inertia\Testing\AssertableInertia as Assert;

function boardFixture(string $role = 'editor'): array
{
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($user, ['role' => $role]);
    $collection = $workspace->collections()->create(['name' => 'Test']);
    $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Tabelle', 'presentation_type' => 'table']);
    $board = $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Board', 'presentation_type' => 'board']);
    $property = $collection->properties()->create(['name' => 'Status', 'key' => 'status', 'type' => 'select']);
    $option = $property->options()->create(['label' => 'Offen', 'value' => 'open']);
    $first = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'A']);
    $second = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'B']);

    return [$user, $workspace, $collection, $board, $property, $option, $first, $second];
}

test('configures board and persists moves and order', function () {
    [$user, $workspace, $collection, $board, $property, $option, $first, $second] = boardFixture();
    $this->actingAs($user)->putJson(route('collections.board.configure', [$workspace, $collection]), ['property_id' => $property->id])->assertOk();
    $url = route('collections.board.move', [$workspace, $collection]);
    $this->actingAs($user)->putJson($url, ['property_id' => $property->id, 'revision' => 0, 'article_id' => $first->id, 'option_id' => $option->id, 'order' => [$second->id, $first->id]])->assertOk();
    expect($board->fresh()->settings['order'])->toBe([$second->id, $first->id]);
    expect($first->propertyValues()->sole()->options()->sole()->id)->toBe($option->id);
    $this->actingAs($user)->get(route('collections.show', [$workspace, $collection]))->assertInertia(fn (Assert $page) => $page->where('boardView.settings.property_id', $property->id)->where('boardView.settings.order', [$second->id, $first->id]));
    $this->actingAs($user)->putJson($url, ['property_id' => $property->id, 'expected_order' => [$second->id, $first->id], 'revision' => 1, 'article_id' => $first->id, 'option_id' => null, 'order' => [$first->id, $second->id]])->assertOk();
    expect($first->propertyValues()->sole()->options()->count())->toBe(0);
});

test('rejects foreign options and incomplete orders without changing data', function () {
    [$user, $workspace, $collection, $board, $property, $option, $first, $second] = boardFixture();
    $board->update(['settings' => ['property_id' => $property->id, 'order' => []]]);
    $other = $collection->properties()->create(['name' => 'Other', 'key' => 'other', 'type' => 'select']);
    $foreignOption = $other->options()->create(['label' => 'Other', 'value' => 'other']);
    $url = route('collections.board.move', [$workspace, $collection]);
    $this->actingAs($user)->putJson($url, ['property_id' => $property->id, 'revision' => 0, 'article_id' => $first->id, 'option_id' => $foreignOption->id, 'order' => [$first->id, $second->id]])->assertUnprocessable();
    $this->actingAs($user)->putJson($url, ['property_id' => $property->id, 'revision' => 0, 'article_id' => $first->id, 'option_id' => $option->id, 'order' => [$first->id]])->assertUnprocessable();
    expect($first->propertyValues()->count())->toBe(0);
    expect($board->fresh()->settings['order'])->toBe([]);
});

test('viewers cannot configure or move board cards', function () {
    [$user, $workspace, $collection, $board, $property, $option, $first, $second] = boardFixture('viewer');
    $this->actingAs($user)->putJson(route('collections.board.configure', [$workspace, $collection]), ['property_id' => $property->id])->assertForbidden();
    $this->actingAs($user)->putJson(route('collections.board.move', [$workspace, $collection]), ['property_id' => $property->id, 'revision' => 0, 'article_id' => $first->id, 'option_id' => $option->id, 'order' => [$first->id, $second->id]])->assertForbidden();
});

test('rejects stale configuration and foreign collection entries', function () {
    [$user, $workspace, $collection, $board, $property, $option, $first, $second] = boardFixture();
    $board->update(['settings' => ['property_id' => $property->id, 'order' => []]]);
    $other = $workspace->collections()->create(['name' => 'Other']);
    $foreign = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $other->id, 'title' => 'Foreign']);
    $url = route('collections.board.move', [$workspace, $collection]);
    $this->actingAs($user)->putJson($url, ['property_id' => $property->id + 999, 'revision' => 0, 'article_id' => $first->id, 'option_id' => null, 'order' => [$first->id, $second->id]])->assertStatus(409);
    $this->actingAs($user)->putJson($url, ['property_id' => $property->id, 'revision' => 0, 'article_id' => $foreign->id, 'option_id' => null, 'order' => [$first->id, $foreign->id]])->assertNotFound();
    expect($board->fresh()->settings['order'])->toBe([]);
});

test('board grouping and moves preserve the chosen icon', function () {
    [$user, $workspace, $collection, $board, $property, $option, $first, $second] = boardFixture();
    $board->update(['settings' => ['property_id' => $property->id, 'order' => [$first->id, $second->id]]]);

    $this->actingAs($user)->patchJson(route('collections.view.icon', [$workspace, $collection]), ['presentation_type' => 'board', 'icon_type' => 'lucide', 'icon' => 'Star'])->assertOk();
    expect($board->fresh()->settings)->toBe(['property_id' => $property->id, 'order' => [$first->id, $second->id], 'icon' => 'Star', 'icon_type' => 'lucide']);
    $this->putJson(route('collections.board.configure', [$workspace, $collection]), ['property_id' => $property->id])->assertOk();
    $this->putJson(route('collections.board.move', [$workspace, $collection]), ['property_id' => $property->id, 'revision' => 0, 'article_id' => $first->id, 'option_id' => $option->id, 'order' => [$second->id, $first->id]])->assertOk();
    expect($board->fresh()->settings)->toBe(['property_id' => $property->id, 'order' => [$second->id, $first->id], 'icon' => 'Star', 'icon_type' => 'lucide']);
});

test('persists board column order without changing card order', function () {
    [$user, $workspace, $collection, $board, $property, $option, $first, $second] = boardFixture();
    $board->update(['settings' => ['property_id' => $property->id, 'order' => [$second->id, $first->id]]]);
    $order = ['option-'.$option->id, 'unassigned'];

    $this->actingAs($user)->putJson(route('collections.board.configure', [$workspace, $collection]), ['property_id' => $property->id, 'column_order' => $order])->assertOk();

    expect($board->fresh()->settings['column_order'])->toBe($order)
        ->and($board->fresh()->settings['order'])->toBe([$second->id, $first->id]);
});

test('rejects invalid board column orders and preserves settings', function () {
    [$user, $workspace, $collection, $board, $property, $option] = boardFixture();
    $settings = ['property_id' => $property->id, 'order' => []];
    $board->update(['settings' => $settings]);

    $this->actingAs($user)->putJson(route('collections.board.configure', [$workspace, $collection]), ['property_id' => $property->id, 'column_order' => ['unassigned', 'option-999999']])->assertUnprocessable();

    expect($board->fresh()->settings)->toBe($settings);
});

test('rejects column order for a board configured with another property', function () {
    [$user, $workspace, $collection, $board, $property, $option] = boardFixture();
    $settings = ['property_id' => 999, 'order' => []];
    $board->update(['settings' => $settings]);

    $this->actingAs($user)->putJson(route('collections.board.configure', [$workspace, $collection]), ['property_id' => $property->id, 'column_order' => ['unassigned', 'option-'.$option->id]])->assertStatus(409);

    expect($board->fresh()->settings)->toBe($settings);
});

test('board can group and move entries by a status property', function () {
    [$user, $workspace, $collection, $board, $property, $option, $first, $second] = boardFixture();
    $property->update(['type' => 'status']);
    $option->update(['status_group' => 'todo']);
    $this->actingAs($user)->putJson(route('collections.board.configure', [$workspace, $collection]), ['property_id' => $property->id])->assertOk();
    $this->putJson(route('collections.board.move', [$workspace, $collection]), ['property_id' => $property->id, 'revision' => 0, 'article_id' => $first->id, 'option_id' => $option->id, 'order' => [$first->id, $second->id]])->assertOk();
    expect($first->propertyValues()->sole()->options()->sole()->id)->toBe($option->id);
});
