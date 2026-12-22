<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Sanctum\Sanctum;

function setupPayload(string $token): array
{
    return ['token' => $token, 'name' => 'Administrator', 'email' => 'admin@example.com', 'password' => 'a-strong-password', 'password_confirmation' => 'a-strong-password'];
}

test('setup requires a configured secret and can only be completed once', function () {
    config(['app.setup_token' => str_repeat('a', 40)]);
    $this->get(route('setup.show'))->assertOk();
    $this->post(route('setup.store'), setupPayload('incorrect'))->assertSessionHasErrors('token');
    $this->assertDatabaseCount('users', 0);

    $this->post(route('setup.store'), [...setupPayload(str_repeat('a', 40)), 'first_name' => 'Thomas', 'last_name' => 'Beispiel'])->assertRedirect(route('workspaces.index'));
    $user = User::query()->where('email', 'admin@example.com')->firstOrFail();
    expect($user->is_admin)->toBeTrue()->and($user->is_active)->toBeTrue();
    expect($user->first_name)->toBe('Thomas')->and($user->last_name)->toBe('Beispiel');
    expect(Hash::check('a-strong-password', $user->password))->toBeTrue();
    $this->assertAuthenticatedAs($user);
    $this->assertDatabaseHas('workspace_user', ['user_id' => $user->id, 'role' => 'owner']);

    auth()->logout();
    $this->get(route('setup.show'))->assertNotFound();
    $this->post(route('setup.store'), setupPayload(str_repeat('a', 40)))->assertNotFound();
    $this->assertDatabaseCount('users', 1);
});

test('a missing or short setup secret cannot create an administrator', function () {
    config(['app.setup_token' => 'short']);
    $this->post(route('setup.store'), setupPayload('short'))->assertSessionHasErrors('token');
    $this->assertDatabaseCount('users', 0);
});

test('existing accounts do not prevent secure initial setup', function () {
    User::factory()->create();
    config(['app.setup_token' => str_repeat('a', 40)]);
    $this->post(route('setup.store'), setupPayload(str_repeat('a', 40)))->assertRedirect(route('workspaces.index'));
    $this->assertDatabaseCount('users', 2);
    $this->assertDatabaseHas('users', ['email' => 'admin@example.com', 'is_admin' => true]);
});

test('public registration is disabled', function () {
    $this->get('/register')->assertNotFound();
    $this->post('/register', setupPayload('unused'))->assertNotFound();
});

test('only administrators can manage users', function () {
    $user = User::factory()->create();
    $this->get(route('administration.users.index'))->assertRedirect(route('login'));
    $this->actingAs($user)->get(route('administration.users.index'))->assertForbidden();
    $this->actingAs($user)->post(route('administration.users.store'), [])->assertForbidden();
    $this->actingAs($user)->patch(route('administration.users.update', $user), ['is_admin' => true, 'is_active' => true])->assertForbidden();
});

test('administrators see their workspaces in user settings', function () {
    $admin = User::factory()->create();
    $admin->forceFill(['is_admin' => true])->save();

    $this->actingAs($admin)->get(route('administration.users.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('profile/users')->has('workspaces', 1));
});

test('administrators can create and deactivate accounts and revoke their tokens', function () {
    $admin = User::factory()->create();
    $admin->forceFill(['is_admin' => true])->save();
    $this->actingAs($admin)->post(route('administration.users.store'), [
        'name' => 'Another User', 'first_name' => 'Another', 'last_name' => 'User', 'email' => 'another@example.com', 'password' => 'secure-password', 'password_confirmation' => 'secure-password', 'is_admin' => false,
    ])->assertRedirect();
    $user = User::query()->where('email', 'another@example.com')->firstOrFail();
    expect($user->is_active)->toBeTrue()->and($user->is_admin)->toBeFalse();
    expect($user->first_name)->toBe('Another')->and($user->last_name)->toBe('User');
    $user->createToken('test');

    $this->patch(route('administration.users.update', $user), ['is_admin' => false, 'is_active' => false])->assertRedirect();
    expect($user->fresh()->is_active)->toBeFalse();
    expect($user->tokens()->count())->toBe(0);
    $this->actingAs($user->fresh())->get(route('workspaces.index'))->assertForbidden();
});

test('disabled users cannot access the API even with a token', function () {
    $user = User::factory()->create()->forceFill(['is_active' => false]);
    $user->save();
    Sanctum::actingAs($user);
    $this->getJson('/api/user')->assertForbidden();
});

test('disabled users cannot sign in with their password', function () {
    $user = User::factory()->create();
    $user->forceFill(['is_active' => false])->save();
    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])->assertSessionHasErrors();
    $this->assertGuest();
});

test('the last active administrator cannot be disabled or demoted', function () {
    $admin = User::factory()->create();
    $admin->forceFill(['is_admin' => true])->save();
    DB::table('installation_state')->where('id', 1)->update(['setup_completed' => true]);
    $this->actingAs($admin)->patch(route('administration.users.update', $admin), ['is_admin' => false, 'is_active' => true])->assertSessionHasErrors('is_admin');
    $this->actingAs($admin)->patch(route('administration.users.update', $admin), ['is_admin' => true, 'is_active' => false])->assertSessionHasErrors('is_admin');
    expect($admin->fresh()->is_admin)->toBeTrue()->and($admin->fresh()->is_active)->toBeTrue();
});

test('an administrator can grant and revoke administrator access when another remains', function () {
    $admin = User::factory()->create();
    $admin->forceFill(['is_admin' => true])->save();
    $user = User::factory()->create();

    $this->actingAs($admin)->patch(route('administration.users.update', $user), ['is_admin' => true, 'is_active' => true])->assertRedirect();
    expect($user->fresh()->is_admin)->toBeTrue();
    $this->actingAs($admin)->patch(route('administration.users.update', $user), ['is_admin' => false, 'is_active' => true])->assertRedirect();
    expect($user->fresh()->is_admin)->toBeFalse();
});

test('the last administrator sees the account protection message in their language', function (string $locale, string $message) {
    $admin = User::factory()->create(['is_admin' => true, 'locale' => $locale]);

    $this->actingAs($admin)->patchJson(route('administration.users.update', $admin), [
        'is_admin' => false,
        'is_active' => true,
    ])->assertUnprocessable()->assertJsonPath('errors.is_admin.0', $message);
})->with([
    ['de', 'Der letzte aktive Administrator kann nicht deaktiviert oder herabgestuft werden.'],
    ['en', 'The last active administrator cannot be deactivated or demoted.'],
]);
