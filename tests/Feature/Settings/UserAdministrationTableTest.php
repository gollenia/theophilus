<?php

use App\Models\User;
use Illuminate\Auth\Events\Login;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

test('successful web logins record the last login without changing the user update time', function () {
    $this->travelTo(Carbon::parse('2026-03-11 12:00:00'));
    $user = User::factory()->create();
    $updatedAt = $user->updated_at;
    $this->travelTo(now()->addDay());

    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'wrong-password'])->assertSessionHasErrors();
    expect($user->fresh()->last_login_at)->toBeNull();

    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])->assertRedirect();
    expect($user->fresh()->last_login_at->equalTo(now()))->toBeTrue()
        ->and($user->fresh()->updated_at->equalTo($updatedAt))->toBeTrue();
});

test('login events outside the web guard do not update the last login', function () {
    $user = User::factory()->create();
    event(new Login('api', $user, false));
    expect($user->fresh()->last_login_at)->toBeNull();
});

test('a later remembered web login updates the timestamp', function () {
    $this->travelTo(Carbon::parse('2026-03-11 12:00:00'));
    $user = User::factory()->create();
    event(new Login('web', $user, false));
    $this->travelTo(Carbon::parse('2026-03-12 15:30:00'));
    event(new Login('web', $user, true));
    expect($user->fresh()->last_login_at->equalTo(now()))->toBeTrue();
});

test('the administrator list exposes display data without avatar paths', function () {
    $admin = User::factory()->create(['name' => 'A Admin']);
    $admin->forceFill(['is_admin' => true])->save();
    $account = User::factory()->create(['name' => 'Z Account']);
    $account->forceFill(['avatar_path' => 'avatars/'.$account->id.'/image.png', 'last_login_at' => '2026-01-02 10:00:00'])->save();

    $this->actingAs($admin)->get(route('administration.users.index'))
        ->assertOk()->assertInertia(fn (Assert $page) => $page->component('profile/users')
        ->where('users.0.last_login_at', null)
        ->where('users.1.last_login_at', '2026-01-02T10:00:00.000000Z')
        ->where('users.1.avatar_url', route('administration.users.avatar', $account, false))
        ->missing('users.1.avatar_path'));
});

test('only administrators can read another users avatar', function () {
    Storage::fake('local');
    $admin = User::factory()->create();
    $admin->forceFill(['is_admin' => true])->save();
    $account = User::factory()->create();
    $path = 'avatars/'.$account->id.'/image.png';
    Storage::disk('local')->put($path, 'image');
    $account->forceFill(['avatar_path' => $path])->save();
    $url = route('administration.users.avatar', $account);

    $this->get($url)->assertRedirect(route('login'));
    $this->actingAs($account)->get($url)->assertForbidden();
    $this->actingAs($admin)->get($url)->assertOk()->assertHeader('Cache-Control', 'no-store, private');
    $account->forceFill(['avatar_path' => 'avatars/'.$admin->id.'/image.png'])->save();
    $this->get($url)->assertNotFound();
});
