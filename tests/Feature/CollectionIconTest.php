<?php

use App\Models\Collection;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

function collectionIconFixture(string $role = 'editor'): array
{
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($user, ['role' => $role]);
    $collection = $workspace->collections()->create(['name' => 'Berge']);
    $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Tabelle', 'presentation_type' => 'table']);
    $workspace->navigationNodes()->create(['navigable_type' => Collection::class, 'navigable_id' => $collection->id, 'position' => 0]);

    return [$user, $workspace, $collection];
}

test('collection icon changes appear in collection and navigation', function (string $type, string $icon) {
    [$user, $workspace, $collection] = collectionIconFixture();
    $this->actingAs($user)->put(route('collections.icon.update', [$workspace, $collection]), ['icon_type' => $type, 'icon' => $icon])->assertRedirect();
    expect($collection->fresh()->icon)->toBe($icon)->and($collection->fresh()->icon_type)->toBe($type);
    $this->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn (Assert $page) => $page->where('collection.icon', $icon)->where('collection.icon_type', $type)->where('articles.0.icon', $icon)->where('articles.0.icon_type', $type));
})->with([['emoji', '⛰️'], ['lucide', 'MountainSnow']]);

test('collection icons can be uploaded viewed and replaced', function () {
    Storage::fake('local');
    [$user, $workspace, $collection] = collectionIconFixture();
    $this->actingAs($user)->post(route('collections.icon.update', [$workspace, $collection]), ['_method' => 'PUT', 'icon_type' => 'upload', 'icon_file' => UploadedFile::fake()->image('icon.png')])->assertRedirect();
    $path = $collection->fresh()->icon_path;
    Storage::disk('local')->assertExists($path);
    $this->get(route('collections.icon.show', [$workspace, $collection]))->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
    $this->put(route('collections.icon.update', [$workspace, $collection]), ['icon_type' => 'emoji', 'icon' => '⛰️'])->assertRedirect();
    Storage::disk('local')->assertMissing($path);
    expect($collection->fresh()->icon_path)->toBeNull();
});

test('icon selector can update a collection through a method-spoofed json request', function () {
    [$user, $workspace, $collection] = collectionIconFixture();
    $this->actingAs($user)->postJson(route('collections.icon.update', [$workspace, $collection]), ['_method' => 'PUT', 'icon_type' => 'lucide', 'icon' => 'Mountain'])->assertRedirect();
    expect($collection->fresh()->icon)->toBe('Mountain');
});

test('viewers may view but cannot change a collection icon', function () {
    Storage::fake('local');
    [$user, $workspace, $collection] = collectionIconFixture('viewer');
    $path = UploadedFile::fake()->image('icon.png')->store('collection-icons', 'local');
    $collection->forceFill(['icon_type' => 'upload', 'icon_path' => $path])->save();
    $this->actingAs($user)->get(route('collections.icon.show', [$workspace, $collection]))->assertOk();
    $this->put(route('collections.icon.update', [$workspace, $collection]), ['icon_type' => 'emoji', 'icon' => '⛰️'])->assertForbidden();
    $this->actingAs(User::factory()->create())->get(route('collections.icon.show', [$workspace, $collection]))->assertForbidden();
    Storage::disk('local')->assertExists($path);
});

test('rejects invalid files and icons without changing the collection', function () {
    Storage::fake('local');
    [$user, $workspace, $collection] = collectionIconFixture();
    $url = route('collections.icon.update', [$workspace, $collection]);
    $this->actingAs($user)->putJson($url, ['icon_type' => 'upload', 'icon_file' => UploadedFile::fake()->create('bad.pdf', 1, 'application/pdf')])->assertUnprocessable()->assertJsonValidationErrors('icon_file');
    $this->putJson($url, ['icon_type' => 'invalid', 'icon' => 'x'])->assertUnprocessable()->assertJsonValidationErrors('icon_type');
    expect($collection->fresh()->icon)->toBeNull();
});

test('preserves the previous icon and removes the new upload when saving fails', function (string $kind) {
    Storage::fake('local');
    [$user, $workspace, $collection] = collectionIconFixture();
    $model = match ($kind) {
        'workspace' => $workspace,
        'article' => $workspace->articles()->create(['title' => 'Test', 'created_by' => $user->id, 'updated_by' => $user->id]),
        'collection' => $collection,
    };
    if ($kind === 'workspace') {
        $workspace->members()->updateExistingPivot($user->id, ['role' => 'owner']);
    }
    $oldPath = UploadedFile::fake()->image('old.png')->store('old-icons', 'local');
    $model->forceFill(['icon_type' => 'upload', 'icon_path' => $oldPath])->save();
    $url = match ($kind) {
        'workspace' => route('workspaces.icon.update', $workspace),
        'article' => route('articles.icon.update', [$workspace, $model]),
        'collection' => route('collections.icon.update', [$workspace, $collection]),
    };
    $model::updating(fn () => throw new RuntimeException('Simulated database failure'));

    try {
        $this->actingAs($user)->put($url, ['icon_type' => 'upload', 'icon_file' => UploadedFile::fake()->image('new.png')])->assertStatus(500);
        Storage::disk('local')->assertExists($oldPath);
        expect($model->fresh()->icon_path)->toBe($oldPath);
        expect(Storage::disk('local')->allFiles($kind.'-icons'))->toBeEmpty();
    } finally {
        $model::flushEventListeners();
    }
})->with(['workspace', 'article', 'collection']);

test('replacing an uploaded icon removes the previous file', function (string $kind) {
    Storage::fake('local');
    [$user, $workspace, $collection] = collectionIconFixture();
    $model = match ($kind) {
        'workspace' => $workspace,
        'article' => $workspace->articles()->create(['title' => 'Test', 'created_by' => $user->id, 'updated_by' => $user->id]),
        'collection' => $collection,
    };
    if ($kind === 'workspace') {
        $workspace->members()->updateExistingPivot($user->id, ['role' => 'owner']);
    }
    $oldPath = UploadedFile::fake()->image('old.png')->store('old-icons', 'local');
    $model->forceFill(['icon_type' => 'upload', 'icon_path' => $oldPath])->save();
    $url = match ($kind) {
        'workspace' => route('workspaces.icon.update', $workspace),
        'article' => route('articles.icon.update', [$workspace, $model]),
        'collection' => route('collections.icon.update', [$workspace, $collection]),
    };

    $this->actingAs($user)->put($url, ['icon_type' => 'upload', 'icon_file' => UploadedFile::fake()->image('new.png')])->assertRedirect();
    Storage::disk('local')->assertMissing($oldPath);
    Storage::disk('local')->assertExists($model->fresh()->icon_path);
})->with(['workspace', 'article', 'collection']);
