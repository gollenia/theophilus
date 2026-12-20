<?php

namespace App\Services;

use App\Models\Task;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class TaskOrdering
{
    /**
     * Reuse only the selected tasks' slots so filtered-out tasks stay in place.
     * Each new task initially occupies its own ID in both views.
     *
     * @param  list<int>  $ids
     * @return array<int, int>
     */
    public static function reorder(Task $task, string $view, array $ids): array
    {
        $column = $view === 'kanban' ? 'kanban_position' : 'list_position';
        $tasks = Task::query()->where('user_id', $task->user_id)->whereKey($ids)
            ->orderBy('id')->lockForUpdate()->get(['id', $column])->keyBy('id');

        if (! $tasks->has($task->id) || $tasks->count() !== count($ids)) {
            throw ValidationException::withMessages(['order.ids' => 'Diese Auswahl kann nicht sortiert werden.']);
        }

        $slots = $tasks->map(fn (Task $item): int => $item->{$column} ?? $item->id)->sort()->values()->all();
        $positions = array_combine($ids, $slots);
        $changed = [];
        foreach ($positions as $id => $slot) {
            if (($tasks[$id]->{$column} ?? $id) !== $slot) {
                $changed[$id] = $slot;
            }
        }

        UpdatePositions::apply(DB::table('tasks')->where('user_id', $task->user_id), $changed, $column, timestamps: false);

        return $positions;
    }
}
