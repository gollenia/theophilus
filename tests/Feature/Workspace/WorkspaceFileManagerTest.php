<?php

use App\Models\FileFolder;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

function fileManagerFixture(): array
{
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'files-workspace']);
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);

    return [$workspace, $editor, $viewer];
}

test('members browse, upload and download workspace files', function () {
    Storage::fake('local');
    [$workspace, $editor, $viewer] = fileManagerFixture();
    $folder = FileFolder::factory()->create(['workspace_id' => $workspace->id]);
    $gpxPath = tempnam(sys_get_temp_dir(), 'file-manager-gpx-');
    file_put_contents($gpxPath, '<?xml version="1.0"?><gpx version="1.1"><trk><name>Test</name></trk></gpx>');
    try {
        $this->actingAs($editor)->post(route('files.store', $workspace), [
            'file' => new UploadedFile($gpxPath, 'wanderung.gpx', null, null, true), 'folder_id' => $folder->id,
        ])->assertRedirect()->assertSessionHasNoErrors();
    } finally {
        unlink($gpxPath);
    }
    $file = WorkspaceFile::query()->sole();
    expect($file->folder_id)->toBe($folder->id)->and($file->original_name)->toBe('wanderung.gpx');
    Storage::disk('local')->assertExists($file->path);
    $this->actingAs($viewer)->get(route('files.index', $workspace))->assertOk()->assertInertia(fn ($page) => $page->component('files/index')->where('files.0.id', $file->id)->missing('files.0.path'));
    $this->get(route('files.download', [$workspace, $file]))->assertOk()->assertDownload('wanderung.gpx');
    $this->post(route('files.store', $workspace), ['file' => UploadedFile::fake()->createWithContent('nein.txt', 'Text')])->assertForbidden();
});

test('rejects disallowed content and isolates files between workspaces', function () {
    Storage::fake('local');
    [$workspace, $editor, $viewer] = fileManagerFixture();
    $foreign = Workspace::factory()->create(['name' => 'Andere', 'slug' => 'files-other']);
    $foreignFolder = FileFolder::factory()->create(['workspace_id' => $foreign->id]);
    $foreignFile = WorkspaceFile::factory()->create(['workspace_id' => $foreign->id]);
    $this->actingAs($editor)->post(route('files.store', $workspace), ['file' => UploadedFile::fake()->createWithContent('script.php', '<?php echo 1;')])->assertSessionHasErrors('file');
    $this->post(route('files.store', $workspace), ['file' => UploadedFile::fake()->create('oversize.pdf', 51201, 'application/pdf')])->assertSessionHasErrors('file');
    $this->post(route('files.store', $workspace), ['file' => UploadedFile::fake()->createWithContent('file.txt', 'Text'), 'folder_id' => $foreignFolder->id])->assertNotFound();
    $this->get(route('files.download', [$workspace, $foreignFile]))->assertNotFound();
    $this->actingAs(User::factory()->create())->get(route('files.index', $workspace))->assertForbidden();
    $this->actingAs($viewer)->delete(route('files.destroy', [$workspace, $foreignFile]))->assertNotFound();
    expect(WorkspaceFile::query()->where('workspace_id', $workspace->id)->count())->toBe(0);
});

test('accepts pdfs, zip archives and powerpoint presentations', function () {
    Storage::fake('local');
    [$workspace, $editor] = fileManagerFixture();
    $zipPath = tempnam(sys_get_temp_dir(), 'file-manager-test-');
    $archive = new ZipArchive;
    $archive->open($zipPath, ZipArchive::OVERWRITE);
    $archive->addFromString('example.txt', 'Beispiel');
    $archive->close();
    try {
        foreach (['archive.zip', 'praesentation.pptx'] as $name) {
            $upload = new UploadedFile($zipPath, $name, 'application/zip', null, true);
            $this->actingAs($editor)->post(route('files.store', $workspace), ['file' => $upload])->assertRedirect()->assertSessionHasNoErrors();
        }
        $this->post(route('files.store', $workspace), ['file' => UploadedFile::fake()->createWithContent('dokument.pdf', "%PDF-1.4\n%%EOF")])->assertRedirect()->assertSessionHasNoErrors();
        expect(WorkspaceFile::query()->count())->toBe(3);
    } finally {
        unlink($zipPath);
    }
});

test('accepts legacy office containers only with the matching office extensions', function () {
    Storage::fake('local');
    [$workspace, $editor] = fileManagerFixture();
    $ole = hex2bin('d0cf11e0a1b11ae1').str_repeat("\0", 1024);
    $path = tempnam(sys_get_temp_dir(), 'file-manager-ole-');
    file_put_contents($path, $ole);
    try {
        $this->actingAs($editor)->post(route('files.store', $workspace), ['file' => new UploadedFile($path, 'vortrag.ppt', null, null, true)])->assertRedirect()->assertSessionHasNoErrors();
        $this->post(route('files.store', $workspace), ['file' => new UploadedFile($path, 'falsch.pdf', null, null, true)])->assertSessionHasErrors('file');
        expect(WorkspaceFile::query()->count())->toBe(1);
    } finally {
        unlink($path);
    }
});

test('editors can delete files while viewers cannot', function () {
    Storage::fake('local');
    [$workspace, $editor, $viewer] = fileManagerFixture();
    $path = UploadedFile::fake()->createWithContent('notizen.txt', 'Notizen')->store('workspace-files', 'local');
    $file = WorkspaceFile::factory()->create(['workspace_id' => $workspace->id, 'path' => $path]);
    $this->actingAs($viewer)->delete(route('files.destroy', [$workspace, $file]))->assertForbidden();
    $this->actingAs($editor)->delete(route('files.destroy', [$workspace, $file]))->assertRedirect();
    $this->assertModelMissing($file);
});

test('file folders support nesting and moves without cycles or removing nonempty folders', function () {
    [$workspace, $editor, $viewer] = fileManagerFixture();
    $this->actingAs($editor)->post(route('files.folders.store', $workspace), ['name' => 'Projekte'])->assertRedirect();
    $parent = FileFolder::query()->sole();
    $this->post(route('files.folders.store', $workspace), ['name' => 'Karten', 'parent_id' => $parent->id])->assertRedirect();
    $child = FileFolder::query()->where('name', 'Karten')->sole();
    $this->patch(route('files.folders.update', [$workspace, $parent]), ['parent_id' => $child->id])->assertSessionHasErrors('parent_id');
    $this->delete(route('files.folders.destroy', [$workspace, $parent]))->assertSessionHasErrors('folder');
    $file = WorkspaceFile::factory()->create(['workspace_id' => $workspace->id, 'folder_id' => $child->id]);
    $this->delete(route('files.folders.destroy', [$workspace, $child]))->assertSessionHasErrors('folder');
    $this->patch(route('files.move', [$workspace, $file]), ['folder_id' => null])->assertRedirect();
    expect($file->fresh()->folder_id)->toBeNull();
    $this->actingAs($viewer)->post(route('files.folders.store', $workspace), ['name' => 'Nein'])->assertForbidden();
});
