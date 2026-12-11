<?php

use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

test('users can upload replace and remove their own profile image', function () {
    Storage::fake('local');
    $user = User::factory()->create();
    $other = User::factory()->create();
    $this->actingAs($user)->from(route('profile.edit'))
        ->post(route('profile.avatar.store'), ['avatar' => UploadedFile::fake()->image('photo.png')])->assertRedirect(route('profile.edit'));
    $first = $user->fresh()->avatar_path;
    expect($first)->toStartWith('avatars/'.$user->id.'/');
    Storage::disk('local')->assertExists($first);
    $this->actingAs($user->fresh())->get(route('profile.edit'))->assertInertia(fn ($page) => $page->where('auth.user.avatar_path', $first));
    $this->actingAs($user->fresh())->get(route('profile.avatar.show'))->assertOk()->assertHeader('Cache-Control', 'no-store, private');
    $this->actingAs($other)->get(route('profile.avatar.show'))->assertNotFound();
    $this->actingAs($user)->post(route('profile.avatar.store'), ['avatar' => UploadedFile::fake()->image('next.jpg')])->assertRedirect();
    $second = $user->fresh()->avatar_path;
    expect($second)->not->toBe($first);
    Storage::disk('local')->assertMissing($first);
    Storage::disk('local')->assertExists($second);
    $this->delete(route('profile.avatar.destroy'))->assertRedirect();
    expect($user->fresh()->avatar_path)->toBeNull();
    Storage::disk('local')->assertMissing($second);
    $this->get(route('profile.avatar.show'))->assertNotFound();
});

test('profile images require authentication and reject non-images and oversized uploads', function () {
    Storage::fake('local');
    $this->post(route('profile.avatar.store'))->assertRedirect(route('login'));
    $this->get(route('profile.avatar.show'))->assertRedirect(route('login'));
    $this->delete(route('profile.avatar.destroy'))->assertRedirect(route('login'));
    $user = User::factory()->create();
    $this->actingAs($user)->postJson(route('profile.avatar.store'), ['avatar' => UploadedFile::fake()->create('file.pdf', 5, 'application/pdf')])
        ->assertUnprocessable()->assertJsonValidationErrors('avatar');
    $this->postJson(route('profile.avatar.store'), ['avatar' => UploadedFile::fake()->image('large.png')->size(5121)])
        ->assertUnprocessable()->assertJsonValidationErrors('avatar');
    expect($user->fresh()->avatar_path)->toBeNull();
});
