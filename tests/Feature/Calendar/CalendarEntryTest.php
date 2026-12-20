<?php

use App\Models\User;
use App\Services\Calendar\CalendarEntry;
use App\Services\Calendar\CalendarEventSource;
use Carbon\CarbonImmutable;

test('the main calendar accepts additional timed event sources in the requested local date range without Google', function () {
    $user = User::factory()->create();
    $source = new class implements CalendarEventSource
    {
        public function entries(User $user, CarbonImmutable $start, CarbonImmutable $end): iterable
        {
            yield new CalendarEntry(
                id: 'appointment:'.$user->id,
                type: 'appointment',
                title: 'Besprechung',
                start: $start->addHours(9)->toIso8601String(),
                end: $end->subHours(14)->toIso8601String(),
                allDay: false,
                url: '/workspaces',
                color: '#2563eb',
            );
        }
    };
    $this->app->instance('test.appointments', $source);
    $this->app->tag(['test.appointments'], CalendarEventSource::class);
    $url = route('calendar.entries', ['start' => '2027-07-01', 'end' => '2027-07-02', 'timezone' => 'Europe/Vienna']);

    $this->getJson($url)->assertUnauthorized();
    $this->actingAs($user)->getJson($url)->assertOk()
        ->assertJsonPath('entries.0.id', 'appointment:'.$user->id)
        ->assertJsonPath('entries.0.start', '2027-07-01T09:00:00+02:00')
        ->assertJsonPath('entries.0.end', '2027-07-01T10:00:00+02:00')
        ->assertJsonPath('entries.0.allDay', false);
});
