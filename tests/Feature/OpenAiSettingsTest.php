<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;

test('users can save their own encrypted openai key without exposing it', function (): void {
    $user = User::factory()->create();
    $other = User::factory()->create();
    $key = 'sk-test-personal-key';
    $this->actingAs($user)->put(route('settings.openai.update'), ['api_key' => $key])->assertRedirect();
    expect($user->fresh()->openai_api_key)->toBe($key)
        ->and(DB::table('users')->where('id', $user->id)->value('openai_api_key'))->not->toBe($key)
        ->and($user->fresh()->toArray())->not->toHaveKey('openai_api_key')
        ->and($other->fresh()->openai_api_key)->toBeNull();
    $this->get(route('settings.openai.index'))->assertOk()->assertDontSee($key)->assertInertia(fn ($page) => $page->where('configured', true)->missing('api_key'));
    $this->delete(route('settings.openai.destroy'))->assertRedirect();
    expect($user->fresh()->openai_api_key)->toBeNull();
});

test('invalid keys are rejected without flashing their content', function (): void {
    $user = User::factory()->create();
    $this->actingAs($user)->put(route('settings.openai.update'), ['api_key' => 'bad-secret'])->assertSessionHasErrors('api_key')->assertSessionMissing('_old_input.api_key');
    expect($user->fresh()->openai_api_key)->toBeNull();
});

test('guest cannot manage openai credentials', function (): void {
    $this->get(route('settings.openai.index'))->assertRedirect(route('login'));
    $this->put(route('settings.openai.update'), ['api_key' => 'sk-test-key'])->assertRedirect(route('login'));
});
