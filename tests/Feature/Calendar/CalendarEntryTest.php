<?php

use App\Models\Task;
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

test('the calendar shows only my open deadlines and respects date-only and timed deadlines', function () {
    $user = User::factory()->create();
    $fields = ['user_id' => $user->id, 'due_date' => '2027-07-01', 'timezone' => 'America/New_York'];
    $allDay = Task::factory()->create($fields);
    $timed = Task::factory()->create([...$fields, 'due_date' => '2027-06-30', 'due_time' => '19:30', 'status' => 'in_progress']);
    Task::factory()->create([...$fields, 'due_time' => '18:00']);
    Task::factory()->create([...$fields, 'status' => 'completed']);
    Task::factory()->create(['user_id' => $user->id]);
    Task::factory()->create(['due_date' => '2027-07-01']);

    $response = $this->actingAs($user)->getJson(route('calendar.entries', [
        'start' => '2027-07-01', 'end' => '2027-07-02', 'timezone' => 'Europe/Vienna',
    ]))->assertOk()->assertJsonCount(2, 'entries');

    $entries = collect($response->json('entries'))->keyBy('id');
    $day = $entries['task_due:'.$allDay->id];
    expect($day['allDay'])->toBeTrue()
        ->and($day['start'])->toBe('2027-07-01')
        ->and($day['end'])->toBe('2027-07-02')
        ->and($day['url'])->toBe(route('tasks.page', ['task' => $allDay->id], false));
    $deadline = $entries['task_due:'.$timed->id];
    expect($deadline['allDay'])->toBeFalse()
        ->and($deadline['type'])->toBe('task_due')
        ->and($deadline['start'])->toBe('2027-06-30T19:30:00-04:00');
});
