<?php

use App\Jobs\GenerateArticlePdf;
use App\Models\Article;
use App\Models\MediaAsset;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use App\Services\PdfBlockRenderer;
use App\Services\PdfDocumentRenderer;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

test('a private s3 bucket stores and serves uploaded audio only to authorized users', function () {
    if (! env('TEST_S3_ENDPOINT')) {
        $this->markTestSkipped('No S3 test bucket configured.');
    }

    config(['filesystems.content_disk' => 's3', 'filesystems.disks.s3' => [
        'driver' => 's3',
        'key' => env('TEST_S3_KEY'),
        'secret' => env('TEST_S3_SECRET'),
        'region' => 'us-east-1',
        'bucket' => env('TEST_S3_BUCKET'),
        'endpoint' => env('TEST_S3_ENDPOINT'),
        'use_path_style_endpoint' => true,
        'throw' => true,
    ]]);
    Storage::purge('s3');
    $workspace = Workspace::factory()->create(['name' => 'S3 test', 'slug' => 's3-test']);
    $owner = User::factory()->create();
    $stranger = User::factory()->create();
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Audio']);
    $article->document()->create(['content' => [], 'content_version' => 1]);

    $response = $this->actingAs($owner)->postJson(route('files.store', $workspace), [
        'file' => UploadedFile::fake()->createWithContent('sound.mp3', 'test audio'),
    ])->assertCreated();
    $file = WorkspaceFile::findOrFail($response->json('id'));
    $migrationPath = 'workspace-files/migration-'.Str::uuid().'.txt';
    $imagePath = 'media-assets/pdf-'.Str::uuid().'.png';
    $largeImagePath = 'media-assets/large-'.Str::uuid().'.png';

    try {
        expect(Storage::disk('s3')->get($file->path))->toBe('test audio');
        $article->document->update(['content' => [['type' => 'audio', 'file_id' => $file->id, 'children' => [['text' => '']]]]]);
        $download = $this->actingAs($owner)->get(route('articles.files.download', [$workspace, $article, $file]))->assertRedirect();
        expect(Http::get($download->headers->get('Location'))->body())->toBe('test audio');
        $audio = $this->get(route('articles.files.audio', [$workspace, $article, $file]))->assertRedirect();
        $range = Http::withHeaders(['Range' => 'bytes=1-3'])->get($audio->headers->get('Location'));
        expect($range->status())->toBe(206)->and($range->header('Content-Range'))->toBe('bytes 1-3/10')->and($range->body())->toBe('est');
        $this->actingAs($stranger)->get(route('articles.files.audio', [$workspace, $article, $file]))->assertForbidden();
        $image = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', true);
        Storage::disk('s3')->put($imagePath, $image);
        $asset = MediaAsset::query()->create(['workspace_id' => $workspace->id, 'uploaded_by' => $owner->id, 'path' => $imagePath, 'original_name' => 'pdf.png', 'mime_type' => 'image/png', 'size' => strlen($image)]);
        $content = [['type' => 'img', 'asset_id' => $asset->id, 'children' => [['text' => '']]]];
        expect(app(PdfBlockRenderer::class)->render($content, $article, $owner))->toContain(base64_encode($image));
        $largeImage = UploadedFile::fake()->image('large.png', 900, 600);
        Storage::disk('s3')->put($largeImagePath, file_get_contents($largeImage->getRealPath()));
        $largeAsset = MediaAsset::query()->create(['workspace_id' => $workspace->id, 'uploaded_by' => $owner->id, 'path' => $largeImagePath, 'original_name' => 'large.png', 'mime_type' => 'image/png', 'size' => $largeImage->getSize()]);
        $thumbnail = $this->actingAs($owner)->get(route('media.preview', [$workspace, $largeAsset, 'size' => 'thumb']))->assertRedirect();
        $imageResponse = Http::get($thumbnail->headers->get('Location'));
        expect($imageResponse->status())->toBe(200)
            ->and($imageResponse->header('Content-Type'))->toBe('image/webp')
            ->and($imageResponse->header('Cache-Control'))->toContain('private', 'max-age=60')
            ->and(getimagesizefromstring($imageResponse->body())[0])->toBe(320);
        Storage::fake('local');
        $exportId = (string) Str::uuid();
        Cache::put('pdf-export:'.$exportId, ['status' => 'pending', 'content' => $content, 'font_family' => 'normal'], now()->addHour());
        (new GenerateArticlePdf($exportId, $article->id, $owner->id))->handle(app(PdfDocumentRenderer::class));
        expect(Storage::disk('local')->get('pdf-exports/'.$exportId.'.pdf'))->toStartWith('%PDF-');
        Storage::disk('local')->put($migrationPath, 'migration test');
        $this->artisan('files:migrate-to-s3', ['--execute' => true])->assertSuccessful();
        expect(Storage::disk('s3')->get($migrationPath))->toBe('migration test');
        $this->artisan('files:migrate-to-s3', ['--execute' => true])->assertSuccessful();
    } finally {
        Storage::disk('s3')->delete([$file->path, $migrationPath, $imagePath, $largeImagePath]);
        Storage::disk('s3')->deleteDirectory('image-variants/'.hash('sha256', $largeImagePath));
    }
});
