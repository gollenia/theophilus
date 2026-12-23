<?php

namespace App\Services\Calendar;

use App\Models\Task;
use App\Models\User;
use Carbon\CarbonImmutable;

class TaskDueDateSource implements CalendarEventSource
{
    public function entries(User $user, CarbonImmutable $start, CarbonImmutable $end): iterable
    {
        // Timed deadlines can fall on a different day in the viewer's time zone.
        $tasks = Task::query()
            ->where('user_id', $user->id)
            ->where('status', '!=', 'completed')
            ->whereBetween('due_date', [$start->subDays(2)->toDateString(), $end->addDay()->toDateString()])
            ->toBase()->get(['id', 'title', 'due_date', 'due_time', 'timezone']);

        foreach ($tasks as $task) {
            $allDay = $task->due_time === null;
            $due = $allDay
                ? CarbonImmutable::parse($task->due_date, $start->timezone)
                : CarbonImmutable::parse($task->due_date.' '.$task->due_time, $task->timezone);
            if ($due < $start || $due >= $end) {
                continue;
            }

            yield new CalendarEntry(
                id: 'task_due:'.$task->id,
                type: 'task_due',
                title: $task->title,
                start: $allDay ? $due->toDateString() : $due->toIso8601String(),
                end: $allDay ? $due->addDay()->toDateString() : $due->addMinute()->toIso8601String(),
                allDay: $allDay,
                url: route('tasks.page', ['task' => $task->id], false),
                color: '#2563eb',
            );
        }
    }
}
