<?php

namespace App\Jobs;

use App\Models\SmtpSettings;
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

    public function __construct(public string $testId, public string $recipient) {}

    public function handle(): void
    {
        if (! SmtpSettings::query()->whereKey(1)->where('test_id', $this->testId)->exists()) {
            return;
        }

        Mail::send(
            ['html' => 'mail.template', 'text' => 'mail.template-text'],
            ['title' => 'Die Verbindung funktioniert', 'content' => 'Diese Testnachricht wurde von Theophilus über die konfigurierte SMTP-Verbindung versendet.'],
            function ($message): void {
                $message->to($this->recipient)->subject('Theophilus – SMTP-Test');
            },
        );

        SmtpSettings::query()->whereKey(1)->where('test_id', $this->testId)->update(['test_status' => 'sent']);
    }

    public function failed(?Throwable $exception): void
    {
        SmtpSettings::query()->whereKey(1)->where('test_id', $this->testId)->update(['test_status' => 'failed']);
    }
}
