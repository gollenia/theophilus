<?php

use App\Jobs\GenerateImageVariants;
use App\Models\Article;
use App\Models\MediaAsset;
use App\Models\MediaFolder;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

test('document uploads respect the selected media folder within the workspace', function (string $route) {
    Storage::fake('local');
    Queue::fake();
    $editor = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Test']);
    $folder = MediaFolder::factory()->create(['workspace_id' => $workspace->id]);
    $other = MediaFolder::factory()->create();
    $url = route($route, [$workspace, $article]);

    $this->actingAs($editor)->post($url, ['image' => UploadedFile::fake()->image('other.png'), 'folder_id' => $other->id])->assertNotFound();
    expect(MediaAsset::query()->count())->toBe(0);
    expect(Storage::disk('local')->allFiles())->toBeEmpty();

    $response = $this->post($url, ['image' => UploadedFile::fake()->image('image.png'), 'folder_id' => (string) $folder->id]);
    $id = $route === 'articles.media.store'
        ? $response->assertCreated()->json('id')
        : $article->refresh()->cover_media_id;
    expect(MediaAsset::query()->findOrFail($id)->folder_id)->toBe($folder->id);
})->with(['articles.media.store', 'articles.cover-image.store']);

test('uploads an image for an editor and serves it to a viewer when referenced', function () {
    Storage::fake('local');
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Bild']);
    $article->document()->create(['content' => []]);

    $response = $this->actingAs($editor)->postJson(route('articles.media.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('bild.png')])->assertCreated();
    $asset = MediaAsset::query()->findOrFail($response->json('id'));
    Storage::disk('local')->assertExists($asset->path);
    $article->document->update(['content' => [['type' => 'img', 'asset_id' => $asset->id, 'children' => [['text' => '']]]]]);

    $this->actingAs($viewer)->get(route('articles.media.show', [$workspace, $article, $asset]))->assertOk();
    $this->postJson(route('articles.media.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('bild.png')])->assertForbidden();
});

test('workspace members can view library images and non-image uploads are rejected', function () {
    Storage::fake('local');
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Notiz']);
    $article->document()->create(['content' => []]);
    $path = UploadedFile::fake()->image('available.png')->store('media-assets', 'local');
    $asset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => $article->id, 'uploaded_by' => $editor->id, 'path' => $path]);

    $this->actingAs($viewer)->get(route('articles.media.show', [$workspace, $article, $asset]))->assertOk();
    $this->actingAs($editor)->postJson(route('articles.media.store', [$workspace, $article]), ['image' => UploadedFile::fake()->create('datei.txt', 1, 'text/plain')])->assertUnprocessable();
});

test('a shared article grants access only to the media referenced in it', function () {
    Storage::fake('local');
    $owner = User::factory()->create();
    $guest = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'test']);
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Geteilt']);
    $path = UploadedFile::fake()->image('shared.png')->store('media-assets', 'local');
    $asset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null, 'uploaded_by' => $owner->id, 'path' => $path]);
    $other = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null, 'uploaded_by' => $owner->id, 'path' => $path]);
    $article->document()->create(['content' => [['type' => 'img', 'asset_id' => $asset->id, 'children' => [['text' => '']]]]]);
    $article->shares()->forceCreate(['invited_by' => $owner->id, 'recipient_user_id' => $guest->id, 'recipient_email' => $guest->email, 'permission' => 'view', 'token_hash' => hash('sha256', 'test'), 'accepted_at' => now()]);

    $this->actingAs($guest)->get(route('articles.media.show', [$workspace, $article, $asset]))->assertOk();
    $this->get(route('articles.media.show', [$workspace, $article, $other]))->assertNotFound();
    $this->get(route('articles.media.show', [$workspace, $article, $asset, 'size' => 'thumb']))->assertOk();
    $this->get(route('articles.media.show', [$workspace, $article, $other, 'size' => 'thumb']))->assertNotFound();
    $this->get(route('media.index', $workspace))->assertForbidden();
    $this->get(route('media.preview', [$workspace, $asset]))->assertForbidden();
});

test('creates and reuses bounded image variants while preserving the original', function () {
    Queue::fake([GenerateImageVariants::class]);
    Storage::fake('local');
    $editor = User::factory()->create();
    $viewer = User::factory()->create();
    $stranger = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Bilder', 'slug' => 'bilder']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Bild']);
    $image = UploadedFile::fake()->image('gross.png', 2400, 1200);
    $this->actingAs($editor)->postJson(route('articles.media.store', [$workspace, $article]), ['image' => $image])->assertCreated();
    $asset = MediaAsset::query()->sole();
    $article->document()->create(['content' => [['type' => 'img', 'asset_id' => $asset->id, 'children' => [['text' => '']]]]]);
    $this->actingAs($stranger)->get(route('articles.media.show', [$workspace, $article, $asset, 'size' => 'thumb']))->assertForbidden();
    $base = 'image-variants/'.hash('sha256', $asset->path);
    Storage::disk('local')->assertMissing($base.'/thumb.webp');
    $this->actingAs($viewer);
    foreach (['thumb' => 320, 'card' => 768, 'content' => 1600, 'cover' => 1920] as $size => $width) {
        $response = $this->get(route('articles.media.show', [$workspace, $article, $asset, 'size' => $size]))->assertOk();
        expect(getimagesizefromstring($response->streamedContent())[0])->toBe($width);
        Storage::disk('local')->assertExists($base.'/'.$size.'.webp');
    }
    $original = $this->get(route('articles.media.show', [$workspace, $article, $asset]))->assertOk();
    expect(getimagesizefromstring($original->streamedContent())[0])->toBe(2400);
    $this->get(route('articles.media.show', [$workspace, $article, $asset, 'size' => '999999']))->assertRedirect();
    $this->get(route('media.preview', [$workspace, $asset, 'size' => 'thumb']))->assertOk();
    $article->forceFill(['cover_image_path' => $asset->path, 'cover_media_id' => $asset->id])->save();
    $cover = $this->get(route('articles.cover-image.show', [$workspace, $article, 'size' => 'card']))->assertOk();
    expect(getimagesizefromstring($cover->streamedContent())[0])->toBe(768);
});

test('small images are not enlarged and generated variants are removed with the media asset', function () {
    Storage::fake('local');
    $editor = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Bilder', 'slug' => 'bilder']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Bild']);
    $this->actingAs($editor)->postJson(route('articles.media.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('klein.png', 200, 100)])->assertCreated();
    $small = MediaAsset::query()->sole();
    $response = $this->get(route('media.preview', [$workspace, $small, 'size' => 'thumb']))->assertOk();
    expect(getimagesizefromstring($response->streamedContent())[0])->toBe(200);
    Storage::disk('local')->assertMissing('image-variants/'.hash('sha256', $small->path).'/thumb.webp');
    $this->postJson(route('articles.media.store', [$workspace, $article]), ['image' => UploadedFile::fake()->image('gross.png', 900, 600)])->assertCreated();
    $large = MediaAsset::query()->whereKeyNot($small->id)->sole();
    $this->get(route('media.preview', [$workspace, $large, 'size' => 'thumb']))->assertOk();
    $variant = 'image-variants/'.hash('sha256', $large->path).'/thumb.webp';
    Storage::disk('local')->assertExists($variant);
    $this->delete(route('media.destroy', [$workspace, $large]))->assertRedirect();
    Storage::disk('local')->assertMissing($variant);
});

test('image variants respect jpeg orientation and preserve transparent images', function () {
    Storage::fake('local');
    $editor = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Bilder', 'slug' => 'bilder']);
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $jpeg = imagecreatetruecolor(1200, 600);
    ob_start();
    imagejpeg($jpeg);
    $bytes = ob_get_clean();
    $exif = "Exif\0\0".'II'.pack('vV', 42, 8).pack('v', 1).pack('vvV', 0x0112, 3, 1).pack('v', 6)."\0\0".pack('V', 0);
    $path = 'media-assets/rotated.jpg';
    Storage::disk('local')->put($path, substr($bytes, 0, 2)."\xff\xe1".pack('n', strlen($exif) + 2).$exif.substr($bytes, 2));
    $asset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null, 'uploaded_by' => $editor->id, 'path' => $path]);
    $response = $this->actingAs($editor)->get(route('media.preview', [$workspace, $asset, 'size' => 'thumb']))->assertOk();
    $dimensions = getimagesizefromstring($response->streamedContent());
    expect($dimensions[0])->toBe(160)->and($dimensions[1])->toBe(320);

    $transparent = imagecreatetruecolor(640, 320);
    imagealphablending($transparent, false);
    imagesavealpha($transparent, true);
    imagefilledrectangle($transparent, 0, 0, 639, 319, imagecolorallocatealpha($transparent, 0, 0, 0, 127));
    ob_start();
    imagepng($transparent);
    Storage::disk('local')->put('media-assets/transparent.png', ob_get_clean());
    $asset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null, 'uploaded_by' => $editor->id, 'path' => 'media-assets/transparent.png']);
    $response = $this->get(route('media.preview', [$workspace, $asset, 'size' => 'thumb']))->assertOk();
    $result = imagecreatefromstring($response->streamedContent());
    expect(imagecolorsforindex($result, imagecolorat($result, 100, 100))['alpha'])->toBe(127);
});
