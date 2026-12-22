<?php

namespace App\Services;

use App\Models\User;
use Closure;
use Illuminate\Support\Collection;
use Illuminate\Support\Traits\Localizable;

final class LocalizationContext
{
    use Localizable;

    private ?string $format = null;

    public function regionalFormat(): string
    {
        return $this->format ?? config('localization.default_format');
    }

    /** @param Collection<int, mixed> $batch */
    public function eachRecipient(Collection $batch, Closure $deliver): void
    {
        $users = User::whereKey($batch->pluck('user_id')->unique()->values()->all())
            ->get(['id', 'locale', 'regional_format'])->keyBy('id');
        foreach ($batch as $item) {
            $this->runFor($users->get($item->user_id), fn () => $deliver($item));
        }
    }

    public function reset(): void
    {
        $this->format = null;
        app()->setLocale(config('localization.default_language'));
    }

    /**
     * @template T
     *
     * @param  Closure(): T  $callback
     * @return T
     */
    public function runFor(?User $user, Closure $callback, ?string $guestLocale = null): mixed
    {
        $previous = $this->format;
        try {
            $this->format = in_array($user?->regional_format, config('localization.formats'), true)
                ? $user->regional_format : config('localization.default_format');

            return $this->withLocale($user?->preferredLocale() ?? $guestLocale ?? config('localization.default_language'), $callback);
        } finally {
            $this->format = $previous;
        }
    }
}
