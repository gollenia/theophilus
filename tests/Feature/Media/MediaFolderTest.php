<?php

use App\Models\MediaAsset;
use App\Models\MediaFolder;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

function mediaFolderFixture(): array
{
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'folders']);
    $editor = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);

    return [$workspace, $editor];
}

test('creates renames and moves nested folders and rejects cycles', function () {
    [$workspace, $editor] = mediaFolderFixture();
    $this->actingAs($editor)->post(route('media.folders.store', $workspace), ['name' => 'Oben'])->assertRedirect();
    $parent = MediaFolder::query()->where('name', 'Oben')->firstOrFail();
    $this->post(route('media.folders.store', $workspace), ['name' => 'Kind', 'parent_id' => $parent->id])->assertRedirect();
    $child = MediaFolder::query()->where('name', 'Kind')->firstOrFail();
    $this->patch(route('media.folders.update', [$workspace, $parent]), ['parent_id' => $child->id])->assertSessionHasErrors('parent_id');
    $this->patch(route('media.folders.update', [$workspace, $child]), ['name' => 'Neu', 'parent_id' => null])->assertRedirect();
    expect($child->fresh()->name)->toBe('Neu')->and($child->fresh()->parent_id)->toBeNull();
});

test('prevents removing folders with children or assets', function () {
    [$workspace, $editor] = mediaFolderFixture();
    $folder = MediaFolder::query()->create(['workspace_id' => $workspace->id, 'name' => 'Ordner']);
    $child = MediaFolder::query()->create(['workspace_id' => $workspace->id, 'name' => 'Kind', 'parent_id' => $folder->id]);
    $this->actingAs($editor)->delete(route('media.folders.destroy', [$workspace, $folder]))->assertSessionHasErrors('folder');
    $child->delete();
    $asset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null, 'folder_id' => $folder->id]);
    $this->delete(route('media.folders.destroy', [$workspace, $folder]))->assertSessionHasErrors('folder');
    $asset->update(['folder_id' => null]);
    $this->delete(route('media.folders.destroy', [$workspace, $folder]))->assertRedirect();
    $this->assertModelMissing($folder);
});

test('uploads and moves media into an authorized folder', function () {
    Storage::fake('local');
    [$workspace, $editor] = mediaFolderFixture();
    $folder = MediaFolder::query()->create(['workspace_id' => $workspace->id, 'name' => 'Bilder']);
    $this->actingAs($editor)->post(route('media.upload', $workspace), ['image' => UploadedFile::fake()->image('bild.png'), 'folder_id' => $folder->id])->assertRedirect();
    $asset = MediaAsset::query()->where('workspace_id', $workspace->id)->firstOrFail();
    expect($asset->folder_id)->toBe($folder->id);
    $this->patch(route('media.move', [$workspace, $asset]), ['folder_id' => null])->assertRedirect();
    expect($asset->fresh()->folder_id)->toBeNull();
});

test('rejects viewers and folders from another workspace', function () {
    [$workspace, $editor] = mediaFolderFixture();
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $other = Workspace::factory()->create(['name' => 'Other', 'slug' => 'other']);
    $folder = MediaFolder::query()->create(['workspace_id' => $other->id, 'name' => 'Fremd']);
    $asset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null]);
    $this->actingAs($viewer)->post(route('media.folders.store', $workspace), ['name' => 'Nein'])->assertForbidden();
    $this->actingAs($editor)->patch(route('media.move', [$workspace, $asset]), ['folder_id' => $folder->id])->assertNotFound();
    $this->post(route('media.folders.store', $workspace), ['name' => 'Nein', 'parent_id' => $folder->id])->assertNotFound();
});
