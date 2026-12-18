<?php

use App\Jobs\GenerateImageVariants;
use App\Models\Article;
use App\Models\MediaAsset;
use App\Models\User;
use App\Models\Workspace;
use App\Services\ImageVariants;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

test('image and cover uploads queue variant generation after commit', function () {
    Storage::fake('local');
    Queue::fake();
    $user = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Bilder', 'slug' => 'bilder']);
    $workspace->members()->attach($user, ['role' => 'editor']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Bild']);
    $this->actingAs($user)->postJson(route('articles.media.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('photo.png')])->assertCreated();
    $image = MediaAsset::query()->sole();
    Queue::assertPushed(GenerateImageVariants::class, fn ($job) => $job->mediaAssetId === $image->id && $job->afterCommit);
    $this->post(route('articles.cover-image.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('cover.png')])->assertRedirect();
    $cover = $article->fresh()->cover_media_id;
    Queue::assertPushed(GenerateImageVariants::class, fn ($job) => $job->mediaAssetId === $cover && $job->afterCommit);
});

test('the queued job prepares variants and remembers when the original is already small enough', function () {
    $disk = Storage::fake('local');
    $workspace = Workspace::factory()->create(['name' => 'Bilder', 'slug' => 'bilder']);
    $user = User::factory()->create();
    $path = UploadedFile::fake()->image('photo.png', 900, 600)->store('media-assets', 'local');
    $asset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null, 'uploaded_by' => $user->id, 'path' => $path]);
    (new GenerateImageVariants($asset->id))->handle(app(ImageVariants::class));
    $thumb = 'image-variants/'.hash('sha256', $path).'/thumb.webp';
    $disk->assertExists($thumb);
    expect(getimagesizefromstring($disk->get($thumb))[0])->toBe(320);
    $this->assertDatabaseHas('image_variant_records', ['disk_key' => ImageVariants::diskKey(), 'original_hash' => hash('sha256', $path), 'size' => 'thumb', 'result_path' => $thumb]);
    $this->assertDatabaseHas('image_variant_records', ['disk_key' => ImageVariants::diskKey(), 'original_hash' => hash('sha256', $path), 'size' => 'content', 'result_path' => $path]);
    expect(DB::table('image_variant_records')->count())->toBe(4);
    app(ImageVariants::class)->delete($path);
    $disk->assertMissing($thumb);
    $this->assertDatabaseCount('image_variant_records', 0);
});

test('recorded variants do not require another storage existence check', function () {
    $disk = Storage::fake('s3');
    config(['filesystems.content_disk' => 's3', 'filesystems.disks.s3.driver' => 's3']);
    $path = UploadedFile::fake()->image('photo.png', 900, 600)->store('media-assets', 's3');
    $variants = app(ImageVariants::class);
    $result = $variants->path($path, 'thumb');
    $mock = Mockery::mock($disk)->makePartial();
    $mock->shouldReceive('exists')->never();
    $mock->shouldReceive('get')->never();
    Storage::set('s3', $mock);
    expect($variants->path($path, 'thumb'))->toBe($result);
});
