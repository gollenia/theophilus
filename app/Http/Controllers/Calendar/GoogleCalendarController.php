<?php

namespace App\Http\Controllers\Calendar;

use App\Http\Controllers\Controller;
use App\Models\GoogleCalendarConnection;
use App\Models\User;
use App\Models\Workspace;
use App\Services\GoogleCalendar;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class GoogleCalendarController extends Controller
{
    public function settings(Request $request, GoogleCalendar $google): Response
    {
        return Inertia::render('profile/google-calendar', [
            'configured' => $google->configured(),
            'redirectUri' => $google->redirectUri(),
            'connected' => GoogleCalendarConnection::query()->where('user_id', $request->user()->id)->exists(),
            'workspaces' => $this->workspaces($request),
        ]);
    }

    public function connect(Request $request, GoogleCalendar $google): RedirectResponse
    {
        abort_unless($google->configured(), 503, 'Google Kalender ist noch nicht konfiguriert.');
        $state = Str::random(64);
        $verifier = Str::random(96);
        $request->session()->put('google_calendar_oauth', ['state' => $state, 'verifier' => $verifier, 'user_id' => $request->user()->id, 'created_at' => now()->timestamp]);
        $query = http_build_query([
            'client_id' => config('services.google_calendar.client_id'), 'redirect_uri' => $google->redirectUri(),
            'response_type' => 'code', 'scope' => implode(' ', GoogleCalendar::SCOPES),
            'access_type' => 'offline', 'prompt' => 'consent', 'state' => $state,
            'code_challenge' => rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '='),
            'code_challenge_method' => 'S256',
        ], '', '&', PHP_QUERY_RFC3986);

        return redirect()->away('https://accounts.google.com/o/oauth2/v2/auth?'.$query);
    }

    public function callback(Request $request, GoogleCalendar $google): RedirectResponse
    {
        $pending = $request->session()->pull('google_calendar_oauth');
        abort_unless(is_array($pending) && is_string($pending['state'] ?? null) && is_string($request->query('state'))
            && hash_equals($pending['state'], $request->query('state')) && ($pending['user_id'] ?? null) === $request->user()->id
            && is_int($pending['created_at'] ?? null) && $pending['created_at'] >= now()->subMinutes(10)->timestamp, 403);
        if ($request->query('error') || ! is_string($request->query('code')) || ! $google->configured()) {
            return redirect()->route('settings.google-calendar.index')->withErrors(['google_calendar' => 'Die Verbindung wurde nicht abgeschlossen.']);
        }
        try {
            $tokens = $google->token(['code' => $request->query('code'), 'code_verifier' => $pending['verifier'], 'grant_type' => 'authorization_code', 'redirect_uri' => $google->redirectUri()]);
            if (! is_string($tokens['refresh_token'] ?? null) || $tokens['refresh_token'] === '') {
                throw ValidationException::withMessages(['google_calendar' => 'Google hat keinen dauerhaften Zugriff erteilt. Bitte verbinde das Konto erneut.']);
            }
            if (isset($tokens['scope']) && (! is_string($tokens['scope']) || array_diff(GoogleCalendar::SCOPES, explode(' ', $tokens['scope'])))) {
                throw ValidationException::withMessages(['google_calendar' => 'Bitte erlaube den Zugriff auf Kalender und Termine.']);
            }
            GoogleCalendarConnection::query()->updateOrCreate(['user_id' => $request->user()->id], [
                'access_token' => $tokens['access_token'], 'refresh_token' => $tokens['refresh_token'], 'expires_at' => now()->addSeconds((int) $tokens['expires_in']),
            ]);
        } catch (ValidationException $exception) {
            return redirect()->route('settings.google-calendar.index')->withErrors($exception->errors());
        }

        return redirect()->route('settings.google-calendar.index');
    }

    public function disconnect(Request $request): RedirectResponse|HttpResponse
    {
        $connection = GoogleCalendarConnection::query()->where('user_id', $request->user()->id)->first();
        if ($connection) {
            try {
                Http::asForm()->connectTimeout(3)->timeout(5)->post('https://oauth2.googleapis.com/revoke', ['token' => $connection->refresh_token]);
            } catch (\Throwable) {
                // Remove the local credentials even if Google is unreachable.
            }
            $connection->delete();
        }

        if ($request->expectsJson()) {
            return response()->noContent();
        }

        return redirect()->route('settings.google-calendar.index', status: 303);
    }

    public function index(Request $request): Response
    {
        return Inertia::render('calendar/index', ['workspaces' => $this->workspaces($request)]);
    }

    public function calendars(Request $request, GoogleCalendar $google): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return response()->json(['calendars' => $google->calendars($user)]);
    }

    public function events(Request $request, GoogleCalendar $google): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $data = $request->validate(['calendar_id' => ['required', 'string', 'max:1024'], 'start' => ['required', 'date'], 'end' => ['required', 'date', 'after:start']]);
        $start = CarbonImmutable::parse($data['start']);
        $end = CarbonImmutable::parse($data['end']);
        if ($start->diffInDays($end) > 400) {
            throw ValidationException::withMessages(['end' => 'Der Zeitraum darf höchstens 400 Tage umfassen.']);
        }

        return response()->json(['events' => $google->events($user, $data['calendar_id'], $start->toIso8601String(), $end->toIso8601String())]);
    }

    public function upcoming(Request $request, GoogleCalendar $google): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $data = $request->validate(['calendar_id' => ['required', 'string', 'max:1024']]);

        return response()->json(['events' => $google->upcomingEvents($user, $data['calendar_id'])]);
    }

    public function store(Request $request, GoogleCalendar $google): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $data = $request->validate([
            'calendar_id' => ['required', 'string', 'max:1024'], 'title' => ['required', 'string', 'max:255'],
            'start' => ['required', 'date_format:Y-m-d\\TH:i'], 'end' => ['required', 'date_format:Y-m-d\\TH:i', 'after:start'],
            'timezone' => ['required', 'timezone'], 'location' => ['nullable', 'string', 'max:1000'], 'description' => ['nullable', 'string', 'max:10000'],
        ]);
        $start = CarbonImmutable::createFromFormat('!Y-m-d\\TH:i', $data['start'], $data['timezone']);
        $end = CarbonImmutable::createFromFormat('!Y-m-d\\TH:i', $data['end'], $data['timezone']);
        if (! $start || ! $end || $start->format('Y-m-d\\TH:i') !== $data['start'] || $end->format('Y-m-d\\TH:i') !== $data['end'] || ! $end->greaterThan($start)) {
            throw ValidationException::withMessages(['start' => 'Bitte gib einen gültigen Zeitraum in deiner Zeitzone an.']);
        }
        $calendars = collect($google->calendars($user));
        abort_unless($calendars->contains(fn (array $calendar): bool => $calendar['id'] === $data['calendar_id'] && $calendar['writable']), 403);
        $event = $google->createEvent($user, $data['calendar_id'], [
            'summary' => $data['title'], 'location' => $data['location'] ?? '', 'description' => $data['description'] ?? '',
            'start' => ['dateTime' => $start->toIso8601String(), 'timeZone' => $data['timezone']],
            'end' => ['dateTime' => $end->toIso8601String(), 'timeZone' => $data['timezone']],
        ]);

        return response()->json(['id' => $event['id']], 201);
    }

    /** @return Collection<int, array{id: int, name: string, slug: string, icon: string|null, icon_type: string|null, description: string|null, color: string|null, role: mixed}> */
    private function workspaces(Request $request): Collection
    {
        return $request->user()->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color'])
            ->map(fn (Workspace $workspace): array => [...$workspace->only(['id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color']), 'role' => $workspace->getRelationValue('pivot')->role]);
    }
}
