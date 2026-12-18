<?php

use App\Models\Article;
use App\Models\MediaAsset;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

test('authorized image variants redirect to a short lived private s3 url', function () {
    $disk = Storage::fake('s3');
    config(['filesystems.content_disk' => 's3', 'filesystems.disks.s3.driver' => 's3']);
    $requests = [];
    $disk->buildTemporaryUrlsUsing(function ($path, $expires, $options) use (&$requests) {
        $requests[] = ['path' => $path, 'expires' => $expires, 'options' => $options];

        return 'https://storage.example.test/'.$path.'?signature=test';
    });
    $this->freezeTime();
    $owner = User::factory()->create();
    $guest = User::factory()->create();
    $stranger = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Bilder', 'slug' => 'bilder']);
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Bild']);
    $article->document()->create(['content' => []]);
    $path = UploadedFile::fake()->image('test.png', 900, 600)->store('media-assets', 's3');
    $asset = MediaAsset::query()->create(['workspace_id' => $workspace->id, 'uploaded_by' => $owner->id, 'path' => $path, 'original_name' => 'test.png', 'mime_type' => 'image/png', 'size' => $disk->size($path)]);
    $article->document->update(['content' => [['type' => 'img', 'asset_id' => $asset->id, 'children' => [['text' => '']]]]]);
    $article->shares()->forceCreate(['invited_by' => $owner->id, 'recipient_user_id' => $guest->id, 'recipient_email' => $guest->email, 'permission' => 'view', 'token_hash' => hash('sha256', 'image-guest'), 'accepted_at' => now()]);
    $article->forceFill(['cover_image_path' => $path])->save();
    $variant = 'image-variants/'.hash('sha256', $path).'/thumb.webp';

    $this->actingAs($stranger)->get(route('media.preview', [$workspace, $asset, 'size' => 'thumb']))->assertForbidden();
    expect($requests)->toBeEmpty();
    $this->actingAs($owner)->get(route('media.preview', [$workspace, $asset, 'size' => 'thumb']))
        ->assertRedirect('https://storage.example.test/'.$variant.'?signature=test')
        ->assertHeader('Cache-Control', 'no-store, private');
    $disk->assertExists($variant);
    expect($requests[0]['path'])->toBe($variant)
        ->and($requests[0]['expires']->timestamp)->toBe(now()->addMinutes(4)->timestamp)
        ->and($requests[0]['options'])->toBe(['ResponseContentType' => 'image/webp', 'ResponseContentDisposition' => 'inline', 'ResponseCacheControl' => 'private, max-age=60']);
    $this->get(route('articles.media.show', [$workspace, $article, $asset, 'size' => 'thumb']))->assertRedirect('https://storage.example.test/'.$variant.'?signature=test');
    $this->get(route('articles.cover-image.show', [$workspace, $article, 'size' => 'thumb']))->assertRedirect('https://storage.example.test/'.$variant.'?signature=test');
    $this->get(route('articles.media.show', [$workspace, $article, $asset]))->assertOk();
    $this->actingAs($guest)->get(route('articles.media.show', [$workspace, $article, $asset, 'size' => 'thumb']))->assertRedirect('https://storage.example.test/'.$variant.'?signature=test');
    $unreferenced = MediaAsset::query()->create(['workspace_id' => $workspace->id, 'uploaded_by' => $owner->id, 'path' => $path, 'original_name' => 'other.png', 'mime_type' => 'image/png', 'size' => $disk->size($path)]);
    $this->get(route('articles.media.show', [$workspace, $article, $unreferenced, 'size' => 'thumb']))->assertNotFound();
    expect($requests)->toHaveCount(1);
    $this->travel(4)->minutes();
    $this->actingAs($owner)->get(route('media.preview', [$workspace, $asset, 'size' => 'thumb']))->assertRedirect();
    expect($requests)->toHaveCount(2);
});

test('small raster originals redirect safely and svg images stay on the application', function () {
    $disk = Storage::fake('s3');
    config(['filesystems.content_disk' => 's3', 'filesystems.disks.s3.driver' => 's3']);
    $requests = [];
    $disk->buildTemporaryUrlsUsing(function ($path, $expires, $options) use (&$requests) {
        $requests[] = $options;

        return 'https://storage.example.test/'.$path;
    });
    $owner = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Bilder', 'slug' => 'bilder-klein']);
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $path = UploadedFile::fake()->image('small.png', 100, 100)->store('media-assets', 's3');
    $asset = MediaAsset::query()->create(['workspace_id' => $workspace->id, 'uploaded_by' => $owner->id, 'path' => $path, 'original_name' => 'small.png', 'mime_type' => 'image/png', 'size' => $disk->size($path)]);
    $this->actingAs($owner)->get(route('media.preview', [$workspace, $asset, 'size' => 'thumb']))->assertRedirect('https://storage.example.test/'.$path);
    expect($requests[0]['ResponseContentType'])->toBe('image/png');
    $disk->put('media-assets/example.svg', '<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    $svg = MediaAsset::query()->create(['workspace_id' => $workspace->id, 'uploaded_by' => $owner->id, 'path' => 'media-assets/example.svg', 'original_name' => 'example.svg', 'mime_type' => 'image/svg+xml', 'size' => 46]);
    $this->get(route('media.preview', [$workspace, $svg, 'size' => 'thumb']))->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
    expect($requests)->toHaveCount(1);
});
