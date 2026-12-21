<?php

use App\Models\Idea;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;
use Illuminate\Support\Facades\Storage;
use Laravel\Passport\Passport;
use Symfony\Component\Console\Command\Command;

Schedule::call(function (): void {
    Idea::query()->where('title', '')->where('updated_at', '<', now()->subWeek())->doesntHave('audios')->delete();
})->daily()->name('clean-empty-ideas')->withoutOverlapping();

Schedule::command('articles:send-reminders')->everyMinute()->withoutOverlapping();
Schedule::command('tasks:send-reminders')->everyMinute()->withoutOverlapping();

Schedule::call(function (): void {
    $disk = Storage::disk('local');
    foreach ($disk->files('pdf-exports') as $path) {
        if ($disk->lastModified($path) < now()->subHour()->timestamp) {
            $disk->delete($path);
        }
    }
})->hourly()->name('clean-expired-pdf-exports')->withoutOverlapping();

Schedule::call(function (): void {
    $disk = Storage::disk('local');
    foreach ($disk->allFiles('transcription-temp') as $path) {
        if ($disk->lastModified($path) < now()->subHours(4)->timestamp) {
            $disk->delete($path);
        }
    }
})->hourly()->name('clean-expired-transcription-files')->withoutOverlapping();

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('passport:ensure-keys', function (): int {
    $privateKey = config('passport.private_key');
    $publicKey = config('passport.public_key');
    if (filled($privateKey) || filled($publicKey)) {
        if (filled($privateKey) && filled($publicKey)) {
            return Command::SUCCESS;
        }

        $this->error('Configure both Passport keys or neither.');

        return Command::FAILURE;
    }

    $privatePath = Passport::keyPath('oauth-private.key');
    $publicPath = Passport::keyPath('oauth-public.key');
    $directory = dirname($privatePath);
    if (! is_dir($directory) && ! mkdir($directory, 0700, true) && ! is_dir($directory)) {
        $this->error('Unable to create the Passport key directory.');

        return Command::FAILURE;
    }

    $lock = fopen($directory.'/.passport-keys.lock', 'c');
    if ($lock === false || ! flock($lock, LOCK_EX)) {
        $this->error('Unable to lock the Passport key directory.');

        return Command::FAILURE;
    }

    try {
        $privateExists = is_file($privatePath);
        $publicExists = is_file($publicPath);
        if ($privateExists && $publicExists) {
            return Command::SUCCESS;
        }
        if ($privateExists || $publicExists) {
            $this->error('Only one Passport key exists; restore the missing key from backup.');

            return Command::FAILURE;
        }

        $previousUmask = umask(0077);
        try {
            return $this->call('passport:keys', ['--no-interaction' => true]);
        } finally {
            umask($previousUmask);
        }
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
})->purpose('Create Passport keys once without replacing existing keys');
