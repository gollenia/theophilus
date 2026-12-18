<?php

use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;

test('workspace members can read collection chart data and see updates', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $collection = $workspace->collections()->create(['name' => 'Verkäufe']);
    $property = $collection->properties()->create(['name' => 'Umsatz', 'key' => 'revenue', 'type' => 'number']);
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Januar']);
    $value = $article->propertyValues()->forceCreate(['property_id' => $property->id, 'value_number' => 42]);

    $this->actingAs($viewer)->getJson(route('chart-data.index', $workspace))->assertOk()->assertJsonFragment(['id' => $collection->id, 'name' => 'Verkäufe']);
    $url = route('chart-data.show', [$workspace, $collection]);
    $this->getJson($url)->assertOk()->assertJsonPath('entries.0.title', 'Januar')->assertJsonPath('entries.0.property_values.0.value_number', fn ($value) => is_numeric($value) && (float) $value === 42.0);
    $value->update(['value_number' => 75]);
    $this->getJson($url)->assertOk()->assertJsonPath('entries.0.property_values.0.value_number', fn ($value) => is_numeric($value) && (float) $value === 75.0);
});

test('collection chart data is restricted to workspace members and scoped collections', function () {
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $other = Workspace::factory()->create(['name' => 'Other', 'slug' => 'other']);
    $member = User::factory()->create();
    $outsider = User::factory()->create();
    $workspace->members()->attach($member, ['role' => 'viewer']);
    $collection = $workspace->collections()->create(['name' => 'Privat']);
    $foreign = $other->collections()->create(['name' => 'Fremd']);

    $this->actingAs($outsider)->getJson(route('chart-data.index', $workspace))->assertForbidden();
    $this->getJson(route('chart-data.show', [$workspace, $collection]))->assertForbidden();
    $this->actingAs($member)->getJson(route('chart-data.show', [$workspace, $foreign]))->assertNotFound();
});
