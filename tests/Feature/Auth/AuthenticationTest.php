<?php

use App\Models\User;

test('authenticates a user with valid credentials', function () {
    $user = User::factory()->create(['password' => 'password']);

    $this->post('/login', [
        'email' => $user->email,
        'password' => 'password',
    ])->assertRedirect('/workspaces');

    $this->assertAuthenticatedAs($user);
});
