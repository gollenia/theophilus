<?php

namespace App\Http\Controllers\Calendar;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\GoogleCalendar;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Validation\ValidationException;
use Throwable;

class CountdownCalendarController extends Controller
{
    public function reference(Request $request, GoogleCalendar $google): JsonResponse
    {
        $data = $request->validate(['calendar_id' => ['required', 'string', 'max:1024'], 'event_id' => ['required', 'string', 'max:1024']]);
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $event = $google->countdownEvent($user, $data['calendar_id'], $data['event_id']);
        if (($event['status'] ?? '') === 'cancelled' || ! is_string($event['id'] ?? null) || ! is_array($event['start'] ?? null)) {
            throw ValidationException::withMessages(['event_id' => 'Der Termin ist nicht verfügbar.']);
        }
        $series = $event['recurringEventId'] ?? null;
        $reference = Crypt::encryptString(json_encode([
            'calendar_id' => $data['calendar_id'],
            'event_id' => is_string($series) && $series !== '' ? $series : $event['id'],
            'recurring' => is_string($series) && $series !== '',
        ], JSON_THROW_ON_ERROR));

        return response()->json(['reference' => $reference])->header('Cache-Control', 'no-store');
    }

    public function show(Request $request, GoogleCalendar $google): JsonResponse
    {
        $data = $request->validate(['reference' => ['required', 'string', 'max:8192']]);
        try {
            $reference = json_decode(Crypt::decryptString($data['reference']), true, flags: JSON_THROW_ON_ERROR);
        } catch (Throwable) {
            throw ValidationException::withMessages(['reference' => 'Der Termin ist nicht verfügbar.']);
        }
        if (! is_array($reference) || ! is_string($reference['calendar_id'] ?? null) || ! is_string($reference['event_id'] ?? null)
            || ! is_bool($reference['recurring'] ?? null) || strlen($reference['calendar_id']) > 1024 || strlen($reference['event_id']) > 1024) {
            throw ValidationException::withMessages(['reference' => 'Der Termin ist nicht verfügbar.']);
        }
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $calendarId = $reference['calendar_id'];
        $timezone = $google->countdownCalendarTimezone($user, $calendarId);
        $event = $reference['recurring']
            ? $google->nextCountdownOccurrence($user, $calendarId, $reference['event_id'], $timezone)
            : $google->countdownEvent($user, $calendarId, $reference['event_id']);
        if ($event === null) {
            return response()->json(['state' => 'no_next'])->header('Cache-Control', 'no-store');
        }
        $start = $event['start']['dateTime'] ?? $event['start']['date'] ?? null;
        if (($event['status'] ?? '') === 'cancelled' || ! is_string($start)) {
            throw ValidationException::withMessages(['reference' => 'Der Termin ist nicht verfügbar.']);
        }
        try {
            $target = CarbonImmutable::parse($start, $timezone)->utc()->toIso8601String();
        } catch (Throwable) {
            throw ValidationException::withMessages(['reference' => 'Der Termin ist nicht verfügbar.']);
        }

        return response()->json([
            'state' => 'available',
            'title' => is_string($event['summary'] ?? null) ? $event['summary'] : 'Termin',
            'start' => $target,
            'all_day_date' => isset($event['start']['dateTime']) ? null : ($event['start']['date'] ?? null),
            'recurring' => $reference['recurring'],
        ])->header('Cache-Control', 'no-store');
    }
}
