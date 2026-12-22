<?php

use App\Jobs\SendSmtpTestMail;
use App\Models\SmtpSettings;
use App\Models\User;
use App\Notifications\QueuedResetPassword;
use App\Notifications\QueuedVerifyEmail;
use App\Services\LocalizationContext;
use App\Services\SmtpConfiguration;
use App\Services\SmtpTestError;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Symfony\Component\Mailer\Exception\TransportException;

function smtpAdmin(): User
{
    $user = User::factory()->create();
    $user->forceFill(['is_admin' => true])->save();

    return $user;
}

function smtpData(): array
{
    return ['host' => 'smtp.example.com', 'port' => 587, 'encryption' => 'starttls', 'username' => 'smtp-user', 'password' => 'smtp-secret', 'from_address' => 'app@example.com', 'from_name' => 'Theophilus'];
}

test('only administrators can read or change smtp settings and queue a test mail', function () {
    $user = User::factory()->create();
    $this->get(route('settings.smtp.index'))->assertRedirect(route('login'));
    $this->actingAs($user)->get(route('settings.smtp.index'))->assertForbidden();
    $this->put(route('settings.smtp.update'), smtpData())->assertForbidden();
    $this->post(route('settings.smtp.test'), ['recipient' => 'test@example.com'])->assertForbidden();
    $this->getJson(route('settings.smtp.status'))->assertForbidden();
});

test('smtp credentials are encrypted and never returned to the browser', function () {
    $admin = smtpAdmin();
    $this->actingAs($admin)->put(route('settings.smtp.update'), smtpData())->assertRedirect();
    expect(DB::table('smtp_settings')->where('id', 1)->value('password'))->not->toBe('smtp-secret');
    expect(SmtpSettings::query()->findOrFail(1)->password)->toBe('smtp-secret');
    $this->get(route('settings.smtp.index'))->assertInertia(fn (Assert $page) => $page
        ->component('profile/smtp')->where('hasPassword', true)->missing('settings.password'));
    $this->put(route('settings.smtp.update'), [...smtpData(), 'password' => '', 'from_name' => 'Changed'])->assertRedirect();
    expect(SmtpSettings::query()->findOrFail(1)->password)->toBe('smtp-secret');
});

test('smtp dialog saves and queues a test without redirecting to the open document', function () {
    Queue::fake();
    $this->actingAs(smtpAdmin())->from('/d/abcdefghijklmnopqrstuv');

    $this->putJson(route('settings.smtp.update'), smtpData())->assertNoContent();
    $this->assertDatabaseHas('smtp_settings', ['id' => 1, 'host' => 'smtp.example.com']);

    $this->postJson(route('settings.smtp.test'), ['recipient' => 'test@example.com'])->assertNoContent();
    Queue::assertPushed(SendSmtpTestMail::class, 1);
});

test('rejects invalid smtp configuration', function () {
    $this->actingAs(smtpAdmin())->put(route('settings.smtp.update'), [...smtpData(), 'port' => 99999, 'encryption' => 'none'])
        ->assertSessionHasErrors(['port', 'encryption']);
    $this->assertDatabaseCount('smtp_settings', 0);
});

test('smtp settings accept the highest valid port', function () {
    $this->actingAs(smtpAdmin())->put(route('settings.smtp.update'), [...smtpData(), 'port' => 65535])
        ->assertRedirect()->assertSessionHasNoErrors();

    $this->assertDatabaseHas('smtp_settings', ['id' => 1, 'port' => 65535]);
});

test('configuration refreshes between jobs and overrides environment settings', function () {
    $service = app(SmtpConfiguration::class);
    $original = config('mail.default');
    $service->apply();
    expect(config('mail.default'))->toBe($original);
    SmtpSettings::query()->create(['id' => 1, ...smtpData()]);
    $service->apply();
    expect(config('mail.default'))->toBe('smtp')
        ->and(config('mail.mailers.smtp.host'))->toBe('smtp.example.com')
        ->and(config('mail.mailers.smtp.require_tls'))->toBeTrue()
        ->and(config('mail.from.address'))->toBe('app@example.com');
    SmtpSettings::query()->whereKey(1)->update(['host' => 'new.example.com', 'encryption' => 'tls']);
    $service->apply();
    expect(config('mail.mailers.smtp.host'))->toBe('new.example.com')
        ->and(config('mail.mailers.smtp.scheme'))->toBe('smtps');
});

test('test mail is queued and records accepted and failed delivery attempts', function () {
    Queue::fake();
    SmtpSettings::query()->create(['id' => 1, ...smtpData()]);
    $this->actingAs(smtpAdmin())->post(route('settings.smtp.test'), ['recipient' => 'test@example.com'])->assertRedirect();
    $settings = SmtpSettings::query()->findOrFail(1);
    expect($settings->test_status)->toBe('pending');
    Queue::assertPushed(SendSmtpTestMail::class, fn ($job) => $job->recipient === 'test@example.com' && $job->testId === $settings->test_id);
    Mail::fake();
    $job = new SendSmtpTestMail($settings->test_id, 'test@example.com');
    $job->handle();
    expect($settings->fresh()->test_status)->toBe('sent');
    $settings->update(['test_status' => 'pending']);
    $job->failed(new RuntimeException('failure'));
    expect($settings->fresh()->test_status)->toBe('failed');
    $settings->refresh()->update(['test_id' => (string) Str::uuid(), 'test_status' => 'pending']);
    $job->handle();
    $job->failed(new RuntimeException('old failure'));
    expect($settings->fresh()->test_status)->toBe('pending');
});

test('password and email verification notifications use the queue', function () {
    Notification::fake();
    $user = User::factory()->create();
    $user->sendPasswordResetNotification('token');
    $user->sendEmailVerificationNotification();
    Notification::assertSentTo($user, QueuedResetPassword::class);
    Notification::assertSentTo($user, QueuedVerifyEmail::class);
    expect(new QueuedResetPassword('token'))->toBeInstanceOf(ShouldQueue::class)
        ->and(new QueuedVerifyEmail)->toBeInstanceOf(ShouldQueue::class);
});

test('smtp jobs resolve current administrator preferences on every attempt and support legacy payloads', function () {
    $id = (string) Str::uuid();
    SmtpSettings::query()->create(['id' => 1, ...smtpData(), 'test_id' => $id, 'test_status' => 'pending']);
    $user = smtpAdmin();
    $job = new SendSmtpTestMail($id, 'mail@example.org', $user->id);
    $legacy = new SendSmtpTestMail($id, 'mail@example.org');
    unset($legacy->userId);
    $original = app()->getLocale();
    $attempts = [];
    Mail::shouldReceive('send')->times(3)->andReturnUsing(function ($view, $data) use (&$attempts) {
        $attempts[] = [app()->getLocale(), app(LocalizationContext::class)->regionalFormat(), $data['title']];
        if (count($attempts) === 1) {
            throw new RuntimeException('retry');
        }
    });
    $user->update(['locale' => 'en', 'regional_format' => 'de-CH']);
    expect(fn () => $job->handle())->toThrow(RuntimeException::class, 'retry');
    expect(app()->getLocale())->toBe($original);
    $user->update(['locale' => 'de', 'regional_format' => 'en-GB']);
    $job->handle();
    $legacy->handle();
    expect($attempts)->toBe([
        ['en', 'de-CH', 'Connection successful'],
        ['de', 'en-GB', 'Die Verbindung funktioniert'],
        ['de', 'de-AT', 'Die Verbindung funktioniert'],
    ]);
});

test('only safe SMTP diagnostics reach the status and the reopened dialog', function () {
    Queue::fake();
    $id = (string) Str::uuid();
    $settings = SmtpSettings::query()->create(['id' => 1, ...smtpData(), 'test_id' => $id, 'test_status' => 'pending']);
    $job = new SendSmtpTestMail($id, 'private@example.com');
    $exception = new TransportException('Failed to authenticate on SMTP server with username "smtp-user". Authenticator "LOGIN" returned "Expected response code "235" but got code "535", with message "535 5.7.8 Authentication failed for private@example.com password=smtp-secret".', 535);
    $exception->appendDebug("AUTH LOGIN\r\n".base64_encode('smtp-secret'));
    $job->failed($exception);
    $expected = '535 5.7.8 Authentication failed';
    expect($settings->fresh()->test_error)->toBe($expected);
    $this->actingAs(smtpAdmin())->getJson(route('settings.smtp.status'))
        ->assertExactJson(['status' => 'failed', 'error' => $expected]);
    $this->get(route('settings.smtp.index'))->assertInertia(fn (Assert $page) => $page
        ->where('settings.test_error', $expected)->missing('settings.password'));

    $this->postJson(route('settings.smtp.test'), ['recipient' => 'test@example.com'])->assertNoContent();
    $job->failed($exception);
    $this->getJson(route('settings.smtp.status'))->assertExactJson(['status' => 'pending', 'error' => null]);
});

test('smtp diagnostics never expose arbitrary reply text or internal exceptions', function (Throwable $exception, ?string $expected) {
    expect(SmtpTestError::describe($exception))->toBe($expected);
})->with([
    [new TransportException('553 Relaying disallowed as private@example.org'), '553 Relaying disallowed'],
    [new TransportException("550 5.7.1 token=abcdef\r\nAUTH PLAIN secret"), '550 5.7.1'],
    [new TransportException('Connection could not be established with host "ssl://secret:465": Connection refused'), 'Connection refused'],
    [new TransportException('Unknown problem: secret'), null],
    [new RuntimeException('535 Authentication failed for private@example.com'), null],
]);
