<?php

namespace App\Jobs;

use App\Models\SmtpSettings;
use App\Models\User;
use App\Services\LocalizationContext;
use App\Services\SmtpTestError;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Mail;
use Throwable;

class SendSmtpTestMail implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var list<int> */
    public array $backoff = [10, 30, 60];

    public function __construct(public string $testId, public string $recipient, public ?int $userId = null) {}

    public function handle(): void
    {
        if (! SmtpSettings::query()->whereKey(1)->where('test_id', $this->testId)->exists()) {
            return;
        }

        $user = isset($this->userId) ? User::find($this->userId) : null;
        app(LocalizationContext::class)->runFor($user, fn () => Mail::send(
            ['html' => 'mail.template', 'text' => 'mail.template-text'],
            ['title' => __('messages.smtp_title'), 'content' => __('messages.smtp_content')],
            function ($message): void {
                $message->to($this->recipient)->subject(__('messages.smtp_subject'));
            },
        ));

        SmtpSettings::query()->whereKey(1)->where('test_id', $this->testId)->update(['test_status' => 'sent', 'test_error' => null]);
    }

    public function failed(?Throwable $exception): void
    {
        SmtpSettings::query()->whereKey(1)->where('test_id', $this->testId)->update([
            'test_status' => 'failed',
            'test_error' => SmtpTestError::describe($exception),
        ]);
    }
}
