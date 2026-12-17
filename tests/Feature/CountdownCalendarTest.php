<?php

use App\Models\GoogleCalendarConnection;
use App\Models\User;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;

beforeEach(function (): void {
    $this->user = User::factory()->create();
    GoogleCalendarConnection::factory()->create(['user_id' => $this->user->id, 'access_token' => 'private-token']);
});

test('a calendar reference hides event information and only works for users who can access it', function (): void {
    Http::preventStrayRequests();
    Http::fake(function (Request $request) {
        if (! $request->hasHeader('Authorization', 'Bearer private-token')) {
            return Http::response(['error' => 'private'], 403);
        }
        if (str_ends_with($request->url(), '/events/meeting')) {
            return Http::response(['id' => 'meeting', 'summary' => 'Vertraulicher Termin', 'start' => ['dateTime' => '2027-01-03T10:00:00+01:00']]);
        }

        return Http::response(['timeZone' => 'Europe/Vienna']);
    });
    $reference = $this->actingAs($this->user)->postJson(route('google-calendar.countdown.reference'), ['calendar_id' => 'private@example.com', 'event_id' => 'meeting'])
        ->assertOk()->assertHeader('Cache-Control', 'no-store, private')->json('reference');
    expect($reference)->not->toContain('private@example.com')->not->toContain('Vertraulicher Termin');
    $this->postJson(route('google-calendar.countdown.show'), ['reference' => $reference])->assertOk()
        ->assertJsonPath('title', 'Vertraulicher Termin')->assertJsonPath('start', '2027-01-03T09:00:00+00:00')->assertJsonPath('all_day_date', null)->assertJsonPath('recurring', false);
    $other = User::factory()->create();
    GoogleCalendarConnection::factory()->create(['user_id' => $other->id, 'access_token' => 'other-token']);
    $this->actingAs($other)->postJson(route('google-calendar.countdown.show'), ['reference' => $reference])
        ->assertUnprocessable()->assertDontSee('Vertraulicher Termin');
    $this->postJson(route('google-calendar.countdown.show'), ['reference' => 'forged'])->assertUnprocessable();
});

test('a recurring event resolves the next future occurrence in the calendar timezone', function (): void {
    $this->travelTo('2026-07-14 08:00:00');
    Http::preventStrayRequests();
    Http::fake([
        '*events/instance' => Http::response(['id' => 'instance', 'recurringEventId' => 'series', 'start' => ['date' => '2026-07-14']]),
        '*events/series/instances*' => Http::response(['items' => [
            ['id' => 'today', 'summary' => 'Heute', 'start' => ['date' => '2026-07-14']],
            ['id' => 'tomorrow', 'summary' => 'Morgen', 'start' => ['date' => '2026-07-15']],
        ]]),
        '*calendars/team' => Http::response(['timeZone' => 'Europe/Vienna']),
    ]);
    $reference = $this->actingAs($this->user)->postJson(route('google-calendar.countdown.reference'), ['calendar_id' => 'team', 'event_id' => 'instance'])->assertOk()->json('reference');

    $this->postJson(route('google-calendar.countdown.show'), ['reference' => $reference])->assertOk()
        ->assertJsonPath('title', 'Morgen')->assertJsonPath('start', '2026-07-14T22:00:00+00:00')->assertJsonPath('all_day_date', '2026-07-15')->assertJsonPath('recurring', true);
    Http::assertSent(fn (Request $request): bool => str_contains($request->url(), '/events/series/instances') && $request->hasHeader('Authorization', 'Bearer private-token'));
});

test('a series without any future occurrences reports no next event', function (): void {
    Http::preventStrayRequests();
    Http::fake([
        '*events/instance' => Http::response(['id' => 'instance', 'recurringEventId' => 'series', 'start' => ['dateTime' => '2027-01-03T10:00:00Z']]),
        '*events/series/instances*' => Http::response(['items' => []]),
        '*calendars/team' => Http::response(['timeZone' => 'UTC']),
    ]);
    $reference = $this->actingAs($this->user)->postJson(route('google-calendar.countdown.reference'), ['calendar_id' => 'team', 'event_id' => 'instance'])->assertOk()->json('reference');

    $this->postJson(route('google-calendar.countdown.show'), ['reference' => $reference])->assertOk()->assertExactJson(['state' => 'no_next']);
});

test('calendar countdown endpoints require authentication', function (): void {
    $this->postJson(route('google-calendar.countdown.reference'), ['calendar_id' => 'team', 'event_id' => 'event'])->assertUnauthorized();
    $this->postJson(route('google-calendar.countdown.show'), ['reference' => 'anything'])->assertUnauthorized();
});
