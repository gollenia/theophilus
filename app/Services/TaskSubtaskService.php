<?php

namespace App\Services;

use App\Models\Task;
use App\Models\TaskSubtask;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class TaskSubtaskService
{
    public function __construct(private TaskFiles $files) {}

    /** @param array<string, mixed> $data */
    public function save(Task $task, TaskSubtask $item, array $data): void
    {
        $wasCompleted = $item->completed;
        $this->persist($task, $item, $data);
        if (! $wasCompleted && $item->completed) {
            $this->ensureUnblocked($task, [$item->id]);
        }
    }

    /** @param list<int>|null $ids */
    private function ensureUnblocked(Task $task, ?array $ids = null): void
    {
        if ($ids === []) {
            return;
        }
        $items = $task->subtasks();
        if ($ids === null) {
            $items->where('completed', false);
        } else {
            $items->whereKey($ids);
        }
        if ($items->whereHas('dependencies', fn ($query) => $query->where('completed', false))->exists()) {
            throw ValidationException::withMessages(['completed' => 'Schließe zuerst alle offenen Vorgänger ab.']);
        }
    }

    /** @param array<string, mixed> $data */
    private function persist(Task $task, TaskSubtask $item, array $data): void
    {
        $item->fill(Arr::only($data, ['title', 'color', 'position', 'start_date', 'due_date', 'estimated_minutes', 'article_id']));
        if ($item->start_date && $item->due_date && $item->start_date->gt($item->due_date)) {
            throw ValidationException::withMessages(['due_date' => 'Das Ende liegt vor dem Beginn.']);
        }

        $this->applyStatus($item, $data);
        if ($item->isDirty()) {
            $task->subtasks()->save($item);
        }
        if (isset($data['dependency_ids'])) {
            $this->dependencies($task, $item, $data['dependency_ids']);
        }
    }

    /** @param array<string, mixed> $data */
    private function applyStatus(TaskSubtask $item, array $data): void
    {
        $status = $data['status'] ?? null;
        $progress = (int) ($data['progress'] ?? $item->progress);
        if (! isset($data['progress'])) {
            if ($status === 'completed' || ($status === null && ($data['completed'] ?? $item->completed))) {
                $progress = 100;
            } elseif ($status === 'pending' || $progress === 100) {
                $progress = 0;
            }
        }
        if ($progress < 0 || $progress > 100) {
            throw ValidationException::withMessages(['progress' => 'Der Fortschritt muss zwischen 0 und 100 liegen.']);
        }
        $status ??= match (true) {
            $progress === 100 => 'completed',
            $progress > 0 || $item->status === 'in_progress' => 'in_progress',
            default => 'pending',
        };
        $done = $progress === 100;
        if (($status === 'completed') !== $done || ($status === 'pending' && $progress > 0)
            || (isset($data['completed']) && (bool) $data['completed'] !== $done)) {
            throw ValidationException::withMessages(['progress' => 'Status, Fortschritt und Erledigung widersprechen sich.']);
        }
        if ($status !== 'pending' && ! $item->completed) {
            $item->started_at ??= now();
        }
        if ($done !== (bool) $item->completed) {
            $item->completed_at = $done ? now() : null;
        }
        $item->status = $status;
        $item->progress = $progress;
        $item->completed = $done;
    }

    /** @param list<int> $ids */
    public function reorder(Task $task, array $ids): void
    {
        $current = $task->subtasks()->pluck('id')->all();
        if (count($current) !== count($ids) || array_diff($current, $ids)) {
            throw ValidationException::withMessages(['order_ids' => 'Die Unteraufgaben haben sich geändert. Bitte neu laden.']);
        }
        UpdatePositions::apply(DB::table('task_subtasks')->where('task_id', $task->id), array_flip($ids));
    }

    /** @param list<int> $ids */
    private function dependencies(Task $task, TaskSubtask $item, array $ids): void
    {
        $graph = $task->subtasks()->with('dependencies:id')->get()->keyBy('id');
        $pending = $ids;
        $visited = [];
        while ($pending !== []) {
            $id = array_pop($pending);
            $node = $graph->get($id);
            if (! $node || $id === $item->id) {
                throw ValidationException::withMessages(['dependency_ids' => 'Ungültige oder zyklische Abhängigkeit.']);
            }
            if (! isset($visited[$id])) {
                $visited[$id] = true;
                array_push($pending, ...$node->dependencies->modelKeys());
            }
        }
        $item->dependencies()->sync($ids);
    }

    /** @param list<array{title:string, completed:bool, id?:int}> $rows */
    public function syncChecklist(Task $task, array $rows): void
    {
        $existing = $task->subtasks()->get()->keyBy('id');
        if ($rows && $existing->isNotEmpty() && ! array_column($rows, 'id')) {
            throw ValidationException::withMessages(['subtasks' => 'Bitte die Aufgaben neu laden.']);
        }
        $completing = [];
        foreach ($rows as $row) {
            if (isset($row['id']) && $row['completed'] && ! $existing->get($row['id'])?->completed) {
                $completing[] = $row['id'];
            }
        }
        $this->ensureUnblocked($task, $completing);
        foreach ($rows as $position => $row) {
            $item = isset($row['id']) ? $existing->pull($row['id']) : new TaskSubtask;
            if (! $item) {
                throw ValidationException::withMessages(['subtasks' => 'Unbekannte Unteraufgabe.']);
            }
            $this->persist($task, $item, ['position' => $position, ...$row]);
        }
        $this->remove($task, $existing->modelKeys());
        // A checklist can also reopen a predecessor in the same request.
        $this->ensureUnblocked($task, $completing);
    }

    /** @param array<int, int> $ids */
    public function remove(Task $task, array $ids): void
    {
        if (! $ids) {
            return;
        }
        $paths = $task->allAttachments()->whereIn('subtask_id', $ids)->pluck('path')->all();
        $task->subtasks()->whereKey($ids)->delete();
        $this->files->cleanupAfterCommit($paths);
    }

    public function status(Task $task): string
    {
        $items = $task->subtasks()->pluck('completed');
        if ($items->isEmpty()) {
            return $task->status;
        }
        if (! $items->contains(false)) {
            return 'completed';
        }

        return $task->status === 'completed' ? 'in_progress' : $task->status;
    }

    public function completeAll(Task $task): void
    {
        $this->ensureUnblocked($task);
        $task->subtasks()->where('completed', false)->whereNull('started_at')->update(['started_at' => now()]);
        $task->subtasks()->where('completed', false)->update(['status' => 'completed', 'progress' => 100, 'completed' => true, 'completed_at' => now()]);
    }

    public function copy(Task $task, Task $next, int $days): void
    {
        $items = $task->subtasks()->with('dependencies:id')->get();
        $rows = [];
        foreach ($items as $item) {
            $rows[] = [
                'task_id' => $next->id, 'title' => $item->title, 'color' => $item->color, 'position' => $item->position,
                'article_id' => $item->article_id, 'estimated_minutes' => $item->estimated_minutes,
                'start_date' => $item->start_date?->copy()->addDays($days)->toDateString(),
                'due_date' => $item->due_date?->copy()->addDays($days)->toDateString(),
                'created_at' => now(), 'updated_at' => now(),
            ];
        }
        TaskSubtask::query()->insert($rows);
        $map = array_combine($items->modelKeys(), $next->subtasks()->pluck('id')->all());
        $edges = [];
        foreach ($items as $item) {
            foreach ($item->dependencies as $dependency) {
                $edges[] = ['subtask_id' => $map[$item->id], 'depends_on_id' => $map[$dependency->id]];
            }
        }
        foreach (array_chunk($edges, 400) as $chunk) {
            DB::table('task_subtask_dependencies')->insert($chunk);
        }

        $files = [];
        foreach ($task->allAttachments()->get() as $file) {
            $files[] = [
                ...$file->only(['path', 'original_name', 'mime_type', 'size']),
                'task_id' => $next->id, 'subtask_id' => $file->subtask_id === null ? null : $map[$file->subtask_id],
                'created_at' => now(), 'updated_at' => now(),
            ];
        }
        foreach (array_chunk($files, 100) as $chunk) {
            $next->allAttachments()->insert($chunk);
        }
    }
}
