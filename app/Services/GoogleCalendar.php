<?php

namespace App\Services;

use App\Models\GoogleCalendarConnection;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class GoogleCalendar
{
    public const SCOPES = ['https://www.googleapis.com/auth/calendar.calendarlist.readonly', 'https://www.googleapis.com/auth/calendar.events'];

    public function configured(): bool
    {
        return filled(config('services.google_calendar.client_id')) && filled(config('services.google_calendar.client_secret'));
    }

    public function redirectUri(): string
    {
        return rtrim((string) config('app.url'), '/').route('settings.google-calendar.callback', absolute: false);
    }

    /**
     * @param  array<string, mixed>  $parameters
     * @return array<string, mixed>
     */
    public function token(array $parameters): array
    {
        try {
            $response = Http::asForm()->connectTimeout(5)->timeout(15)->post('https://oauth2.googleapis.com/token', [
                ...$parameters,
                'client_id' => config('services.google_calendar.client_id'),
                'client_secret' => config('services.google_calendar.client_secret'),
            ]);
            $data = $response->json();
            if ($response->successful() && is_array($data) && is_string($data['access_token'] ?? null) && is_numeric($data['expires_in'] ?? null) && (int) $data['expires_in'] > 0) {
                return $data;
            }
        } catch (\Throwable) {
            // Return a generic message without exposing credentials or upstream responses.
        }

        throw ValidationException::withMessages(['google_calendar' => 'Die Verbindung zu Google Kalender ist fehlgeschlagen. Bitte versuche es erneut oder verbinde dein Konto erneut.']);
    }

    private function accessToken(User $user): string
    {
        return DB::transaction(function () use ($user): string {
            $connection = GoogleCalendarConnection::query()->where('user_id', $user->id)->lockForUpdate()->first();
            if (! $connection) {
                throw ValidationException::withMessages(['google_calendar' => 'Bitte verbinde zuerst dein Google-Konto.']);
            }
            if ($connection->expires_at->lte(now()->addMinute())) {
                $tokens = $this->token(['grant_type' => 'refresh_token', 'refresh_token' => $connection->refresh_token]);
                $connection->update(['access_token' => $tokens['access_token'], 'expires_at' => now()->addSeconds((int) $tokens['expires_in'])]);
            }

            return $connection->access_token;
        });
    }

    /**
     * @param  array<string, mixed>  $query
     * @return array<string, mixed>
     */
    private function get(User $user, string $url, array $query = []): array
    {
        $accessToken = $this->accessToken($user);
        try {
            $response = Http::withToken($accessToken)->connectTimeout(5)->timeout(15)->get($url, $query);
            $data = $response->json();
            if ($response->successful() && is_array($data)) {
                return $data;
            }
        } catch (\Throwable) {
            // Return a generic message without exposing credentials or upstream responses.
        }

        throw ValidationException::withMessages(['google_calendar' => 'Google Kalender ist nicht erreichbar. Bitte versuche es erneut oder verbinde dein Konto erneut.']);
    }

    /** @return list<array{id: string, name: string, primary: bool, writable: bool, color: string|null}> */
    public function calendars(User $user): array
    {
        $calendars = [];
        $pageToken = null;
        do {
            $query = ['maxResults' => 250, 'showHidden' => 'true'];
            if ($pageToken) {
                $query['pageToken'] = $pageToken;
            }
            $data = $this->get($user, 'https://www.googleapis.com/calendar/v3/users/me/calendarList', $query);
            foreach ($data['items'] ?? [] as $item) {
                if (! is_array($item) || ! is_string($item['id'] ?? null) || ($item['deleted'] ?? false)) {
                    continue;
                }
                $calendars[] = [
                    'id' => $item['id'], 'name' => (string) ($item['summaryOverride'] ?? $item['summary'] ?? 'Kalender'),
                    'primary' => (bool) ($item['primary'] ?? false),
                    'writable' => in_array($item['accessRole'] ?? '', ['owner', 'writer', 'writerWithoutPrivateAccess'], true),
                    'color' => is_string($item['backgroundColor'] ?? null) && preg_match('/^#[a-fA-F0-9]{6}$/', $item['backgroundColor']) ? $item['backgroundColor'] : null,
                ];
            }
            $pageToken = is_string($data['nextPageToken'] ?? null) ? $data['nextPageToken'] : null;
        } while ($pageToken);

        return $calendars;
    }

    /** @return list<array<string, mixed>> */
    public function events(User $user, string $calendarId, string $start, string $end): array
    {
        $events = [];
        $pageToken = null;
        do {
            $query = ['timeMin' => $start, 'timeMax' => $end, 'singleEvents' => 'true', 'orderBy' => 'startTime', 'maxResults' => 2500];
            if ($pageToken) {
                $query['pageToken'] = $pageToken;
            }
            $data = $this->get($user, 'https://www.googleapis.com/calendar/v3/calendars/'.rawurlencode($calendarId).'/events', $query);
            foreach ($data['items'] ?? [] as $item) {
                if (is_array($item) && ($item['status'] ?? '') !== 'cancelled') {
                    $events[] = $item;
                }
            }
            $pageToken = is_string($data['nextPageToken'] ?? null) ? $data['nextPageToken'] : null;
        } while ($pageToken);

        return $events;
    }

    /** @return list<array<string, mixed>> */
    public function upcomingEvents(User $user, string $calendarId): array
    {
        $events = [];
        $pageToken = null;
        $timeMin = now()->toRfc3339String();
        do {
            $query = [
                'timeMin' => $timeMin,
                'singleEvents' => 'true',
                'orderBy' => 'startTime',
                'maxResults' => 5,
            ];
            if ($pageToken) {
                $query['pageToken'] = $pageToken;
            }
            $data = $this->get($user, 'https://www.googleapis.com/calendar/v3/calendars/'.rawurlencode($calendarId).'/events', $query);
            foreach ($data['items'] ?? [] as $item) {
                if (is_array($item) && is_string($item['id'] ?? null) && ($item['status'] ?? '') !== 'cancelled'
                    && (is_string($item['start']['dateTime'] ?? null) || is_string($item['start']['date'] ?? null))) {
                    $events[] = $item;
                }
            }
            $pageToken = is_string($data['nextPageToken'] ?? null) ? $data['nextPageToken'] : null;
        } while ($pageToken && count($events) < 5);

        return array_slice($events, 0, 5);
    }

    /** @return array<string, mixed> */
    public function countdownEvent(User $user, string $calendarId, string $eventId): array
    {
        return $this->get($user, 'https://www.googleapis.com/calendar/v3/calendars/'.rawurlencode($calendarId).'/events/'.rawurlencode($eventId));
    }

    /** @return array<string, mixed>|null */
    public function nextCountdownOccurrence(User $user, string $calendarId, string $seriesId, string $timezone): ?array
    {
        $pageToken = null;
        do {
            $query = ['timeMin' => now()->toRfc3339String(), 'maxResults' => 100];
            if ($pageToken) {
                $query['pageToken'] = $pageToken;
            }
            $data = $this->get($user, 'https://www.googleapis.com/calendar/v3/calendars/'.rawurlencode($calendarId).'/events/'.rawurlencode($seriesId).'/instances', $query);
            foreach ($data['items'] ?? [] as $event) {
                if (! is_array($event) || ($event['status'] ?? '') === 'cancelled') {
                    continue;
                }
                $start = $event['start']['dateTime'] ?? $event['start']['date'] ?? null;
                if (is_string($start)) {
                    try {
                        if (CarbonImmutable::parse($start, $timezone)->isFuture()) {
                            return $event;
                        }
                    } catch (\Throwable) {
                        continue;
                    }
                }
            }
            $pageToken = is_string($data['nextPageToken'] ?? null) ? $data['nextPageToken'] : null;
        } while ($pageToken);

        return null;
    }

    public function countdownCalendarTimezone(User $user, string $calendarId): string
    {
        $calendar = $this->get($user, 'https://www.googleapis.com/calendar/v3/calendars/'.rawurlencode($calendarId));
        $timezone = $calendar['timeZone'] ?? null;
        if (! is_string($timezone)) {
            throw ValidationException::withMessages(['google_calendar' => 'Die Zeitzone des Kalenders ist nicht verfügbar.']);
        }
        try {
            new \DateTimeZone($timezone);
        } catch (\Exception) {
            throw ValidationException::withMessages(['google_calendar' => 'Die Zeitzone des Kalenders ist nicht verfügbar.']);
        }

        return $timezone;
    }

    /**
     * @param  array<string, mixed>  $event
     * @return array<string, mixed>
     */
    public function createEvent(User $user, string $calendarId, array $event): array
    {
        $accessToken = $this->accessToken($user);
        try {
            $response = Http::withToken($accessToken)->connectTimeout(5)->timeout(15)
                ->post('https://www.googleapis.com/calendar/v3/calendars/'.rawurlencode($calendarId).'/events', $event);
            $data = $response->json();
            if ($response->successful() && is_array($data) && is_string($data['id'] ?? null)) {
                return $data;
            }
        } catch (\Throwable) {
            // Do not retry event creation: Google may already have accepted the request.
        }

        throw ValidationException::withMessages(['google_calendar' => 'Der Termin konnte nicht bestätigt werden. Bitte prüfe deinen Google Kalender, bevor du es erneut versuchst.']);
    }
}
