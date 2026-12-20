<?php

use Illuminate\Support\Facades\Storage;

test('migration copies only persistent content and can safely be repeated', function () {
    Storage::fake('local');
    Storage::fake('s3');
    Storage::disk('local')->put('workspace-files/example.txt', 'content');
    Storage::disk('local')->put('avatars/1/avatar.png', 'image');
    Storage::disk('local')->put('transcription-temp/part.mp3', 'temporary');
    Storage::disk('local')->put('oauth-private.key', 'secret');

    $this->artisan('files:migrate-to-s3')->assertSuccessful();
    Storage::disk('s3')->assertMissing('workspace-files/example.txt');
    $this->artisan('files:migrate-to-s3', ['--execute' => true])->assertSuccessful();
    expect(Storage::disk('s3')->get('workspace-files/example.txt'))->toBe('content');
    Storage::disk('s3')->assertExists('avatars/1/avatar.png');
    Storage::disk('s3')->assertMissing(['transcription-temp/part.mp3', 'oauth-private.key']);
    Storage::disk('local')->assertExists('workspace-files/example.txt');
    $this->artisan('files:migrate-to-s3', ['--execute' => true])->assertSuccessful();
});

test('migration does not overwrite a different existing destination file', function () {
    Storage::fake('local');
    Storage::fake('s3');
    Storage::disk('local')->put('workspace-files/example.txt', 'source');
    Storage::disk('s3')->put('workspace-files/example.txt', 'different');

    $this->artisan('files:migrate-to-s3', ['--execute' => true])->assertFailed();
    expect(Storage::disk('s3')->get('workspace-files/example.txt'))->toBe('different');
    expect(Storage::disk('local')->get('workspace-files/example.txt'))->toBe('source');
});
