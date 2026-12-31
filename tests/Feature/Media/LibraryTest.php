<?php

use App\Models\Article;
use App\Models\MediaAsset;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

test('library rename keeps object keys and enforces the workspace, extension and permissions', function ($class, $route, $ext) {
    $workspace = Workspace::factory()->create(['name' => 'Team', 'slug' => 'team']);
    $other = Workspace::factory()->create(['name' => 'Other', 'slug' => 'other']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $other->members()->attach($user, ['role' => 'owner']);
    $item = $class::factory()->create([...($class === MediaAsset::class ? ['article_id' => null] : []), 'workspace_id' => $workspace->id, 'original_name' => "Test.$ext"]);
    $url = route($route, [$workspace, $item]);
    $data = ['name' => "Neuer Titel.$ext"];
    $path = $item->path;
    $disk = Storage::fake(config('filesystems.content_disk'));
    $disk->put($path, 'test');
    $this->actingAs($user)->patch($url, $data)->assertForbidden();
    $this->patch(route($route, [$other, $item]), $data)->assertNotFound();
    $workspace->members()->updateExistingPivot($user, ['role' => 'editor']);
    foreach (['', 'neuer.exe', "../test.$ext", "a\\b.$ext", "a\nb.$ext", ".$ext"] as $invalid) {
        $this->patchJson($url, ['name' => $invalid])->assertUnprocessable()->assertJsonValidationErrors('name');
    }
    $this->patch($url, $data)->assertRedirect()->assertSessionHasNoErrors();
    expect($item->refresh()->original_name)->toBe($data['name'])->and($item->path)->toBe($path);
    $disk->assertExists($path);
    if ($item instanceof WorkspaceFile) {
        $this->get(route('files.download', [$workspace, $item]))->assertDownload($data['name']);
    }
})->with([[MediaAsset::class, 'media.rename', 'png'], [WorkspaceFile::class, 'files.rename', 'pdf']]);

test('library views use compact references and folder options skip item queries', function () {
    $workspace = Workspace::factory()->create(['name' => 'Team', 'slug' => 'team']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $this->actingAs($user);
    $article = Article::factory()->for($workspace)->create(['title' => 'Test']);
    $asset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null]);
    $file = WorkspaceFile::factory()->create(['workspace_id' => $workspace->id]);
    $doc = $article->document()->create(['content' => [['type' => 'columns', 'children' => [
        ['type' => 'img', 'asset_id' => $asset->id], ['type' => 'audio', 'file_id' => $file->id], ['type' => 'file', 'file_id' => $file->id],
    ]]]]);
    foreach (['media' => 'assets', 'files' => 'files'] as $name => $key) {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson(route($name.'.options', [$workspace, 'folders_only' => 1]))->assertExactJson(['folders' => []]);
        expect(implode(' ', array_column(DB::getQueryLog(), 'query')))->not->toContain($name === 'media' ? 'media_assets' : 'workspace_files');
        DB::flushQueryLog();
        $this->get(route($name.'.index', $workspace))->assertInertia(fn ($page) => $page->has("$key.0.usages", 1)->where("$key.0.usages.0.id", $article->id));
        $queries = collect(DB::getQueryLog())->pluck('query')->filter(fn ($sql) => str_contains($sql, 'article_documents'));
        DB::disableQueryLog();
        expect($queries)->toHaveCount(1)->and($queries->first())->not->toContain('content');
    }
    $doc->update(['content' => []]);
    expect($doc->refresh()->media_ids)->toBeNull()->and($doc->file_ids)->toBeNull();
});
