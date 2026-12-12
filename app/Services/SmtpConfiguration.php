<?php

namespace App\Services;

use App\Models\SmtpSettings;
use Illuminate\Support\Facades\Schema;

class SmtpConfiguration
{
    private mixed $defaultMailer;

    private mixed $smtp;

    private mixed $from;

    public function __construct()
    {
        $this->defaultMailer = config('mail.default');
        $this->smtp = config('mail.mailers.smtp');
        $this->from = config('mail.from');
    }

    public function apply(): void
    {
        config(['mail.default' => $this->defaultMailer, 'mail.mailers.smtp' => $this->smtp, 'mail.from' => $this->from]);
        $settings = Schema::hasTable('smtp_settings') ? SmtpSettings::query()->find(1) : null;
        if ($settings) {
            config([
                'mail.default' => 'smtp',
                'mail.mailers.smtp' => [
                    'transport' => 'smtp', 'scheme' => $settings->encryption === 'tls' ? 'smtps' : 'smtp',
                    'host' => $settings->host, 'port' => $settings->port,
                    'username' => $settings->username, 'password' => $settings->password,
                    'require_tls' => $settings->encryption === 'starttls', 'timeout' => 20,
                ],
                'mail.from' => ['address' => $settings->from_address, 'name' => $settings->from_name],
            ]);
        }
        app('mail.manager')->forgetMailers();
    }
}
