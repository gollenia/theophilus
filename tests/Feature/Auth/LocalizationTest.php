<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\InboxItem;
use App\Models\Task;
use App\Models\User;
use App\Services\LocalizationContext;
use Illuminate\Http\Request;
use Illuminate\Queue\Events\JobAttempted;
use Illuminate\Queue\Events\JobProcessing;
use Illuminate\Queue\Jobs\DatabaseJob;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Event;

test('only the current account can change its language and independent regional format', function () {
    $url = route('profile.localization.update');
    $values = ['locale' => 'en', 'regional_format' => 'de-CH'];
    $user = User::factory()->create();
    $other = User::factory()->create();
    $this->patchJson($url, $values)->assertUnauthorized();
    $this->actingAs($user)->patchJson($url, ['locale' => 'fr', 'regional_format' => 'UTC'])
        ->assertUnprocessable()->assertJsonValidationErrors(['locale', 'regional_format']);
    $this->patchJson($url, $values + ['user_id' => $other->id])->assertNoContent();
    expect($user->fresh()->only(array_keys($values)))->toEqual($values);
    $this->get(route('profile.edit'))->assertSee('<html lang="en">', false)
        ->assertInertia(fn ($page) => $page->where('localization.locale', 'en')->where('localization.regional_format', 'de-CH'));
    $this->actingAs($other)->get(route('profile.edit'))->assertInertia(fn ($page) => $page->where('localization.locale', 'de')->where('localization.regional_format', 'de-AT'));
});

test('scoped locale restores language and region after nesting, failures and retries', function () {
    $context = app(LocalizationContext::class);
    $user = User::factory()->make(['locale' => 'en', 'regional_format' => 'de-CH']);
    $original = app()->getLocale();
    $read = fn () => [app()->getLocale(), $context->regionalFormat(), __('messages.untitled')];
    $task = function () use ($context, $read) {
        expect($read())->toBe(['en', 'de-CH', 'Untitled']);
        expect($context->runFor(null, $read))->toBe(['de', 'de-AT', 'Unbenannt']);
        expect($read())->toBe(['en', 'de-CH', 'Untitled']);
        throw new RuntimeException('retry');
    };
    expect(fn () => $context->runFor($user, $task))->toThrow(RuntimeException::class, 'retry');
    expect(app()->getLocale())->toBe($original)->and($context->regionalFormat())->toBe('de-AT');
    $user->locale = 'unsupported';
    $user->regional_format = 'invalid';
    expect($context->runFor($user, $read))->toBe(['de', 'de-AT', 'Unbenannt']);
});

test('queue boundaries clear leaked state including failed attempts', function () {
    $job = Mockery::mock(DatabaseJob::class);
    $job->shouldReceive('payload')->andReturn([]);
    app()->setLocale('en');
    event(new JobProcessing('database', $job));
    expect(app()->getLocale())->toBe('de');
    app()->setLocale('en');
    event(new JobAttempted('database', $job, new RuntimeException));
    expect(app()->getLocale())->toBe('de');
});

test('task reminder batches isolate each recipient without translating task titles', function () {
    $context = app(LocalizationContext::class);
    $seen = [];
    Event::listen('eloquent.creating: '.InboxItem::class, function ($item) use (&$seen, $context) {
        $seen[$item->recipient_id] = [app()->getLocale(), $context->regionalFormat(), $item->title];
    });
    foreach ([['en', 'de-DE'], ['de', 'en-US']] as [$locale,$region]) {
        $user = User::factory()->create(['locale' => $locale, 'regional_format' => $region]);
        Task::factory()->create(['user_id' => $user->id, 'title' => 'Mein Text', 'remind_at' => now()->subMinute()]);
        $expected[$user->id] = [$locale, $region, 'Mein Text'];
    }
    $this->artisan('tasks:send-reminders')->assertSuccessful();
    expect($seen)->toBe($expected);
});

test('Laravel catalogs have the same keys and placeholders in all supported languages', function () {
    $catalog = function (string $locale) {
        $lines = json_decode(file_get_contents(lang_path($locale.'.json')), true, flags: JSON_THROW_ON_ERROR);
        foreach (glob(lang_path($locale.'/*.php')) as $file) {
            $lines[pathinfo($file, PATHINFO_FILENAME)] = require $file;
        }

        return collect(Arr::dot($lines))->sortKeys()->map(function ($line) {
            expect($line)->toBeString()->and(trim($line))->not->toBeEmpty();
            preg_match_all('/:[a-zA-Z_]+/', $line, $matches);
            sort($matches[0]);

            return $matches[0];
        })->all();
    };
    foreach (config('localization.languages') as $locale) {
        expect($catalog($locale))->toBe($catalog('de'));
    }
});

test('partial profile reloads carry the current language and independent regional format', function () {
    $user = User::factory()->create(['locale' => 'en', 'regional_format' => 'de-AT']);
    $version = app(HandleInertiaRequests::class)->version(Request::create('/'));

    $this->actingAs($user)->withHeaders([
        'X-Inertia' => 'true',
        'X-Inertia-Version' => $version ?? '',
        'X-Inertia-Partial-Component' => 'profile/edit',
        'X-Inertia-Partial-Data' => 'auth',
    ])->get(route('profile.edit'))
        ->assertOk()
        ->assertJsonMissingPath('props.passkeys')
        ->assertJsonPath('props.localization.locale', 'en')
        ->assertJsonPath('props.localization.regional_format', 'de-AT');
});

test('guest pages use supported browser languages without changing account or process defaults', function () {
    $previous = app()->getLocale();
    $this->withHeader('Accept-Language', 'fr-FR, en-US;q=0.9, de;q=0.7')
        ->get('/login')->assertInertia(fn ($page) => $page->where('localization.locale', 'en'));
    $this->withHeader('Accept-Language', 'fr-FR')
        ->get('/login')->assertInertia(fn ($page) => $page->where('localization.locale', 'de'));

    $user = User::factory()->create(['locale' => 'de']);
    $this->actingAs($user)->withHeader('Accept-Language', 'en-GB')
        ->get('/workspaces')->assertInertia(fn ($page) => $page->where('localization.locale', 'de'));
    expect(app()->getLocale())->toBe($previous);
});

test('failed sign-in messages follow the guest language', function (string $language, string $message) {
    $this->withHeader('Accept-Language', $language)
        ->postJson('/login', ['email' => 'guest@example.org', 'password' => 'invalid-password'])
        ->assertUnprocessable()->assertJsonPath('errors.email.0', $message);
})->with([
    ['de-AT', 'E-Mail-Adresse oder Passwort ist falsch.'],
    ['en-US', 'The email address or password is incorrect.'],
]);
