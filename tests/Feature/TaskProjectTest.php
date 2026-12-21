<?php

use App\Models\Task;
use App\Models\TaskSubtask;
use App\Models\User;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->project = Task::factory()->create(['user_id' => $this->user->id]);
    $this->actingAs($this->user);
});

test('the project page belongs only to the task owner', function () {
    $url = route('tasks.project', $this->project);
    $this->get($url)->assertOk()->assertInertia(fn ($page) => $page->component('tasks/project')->where('projectId', $this->project->id));
    $this->actingAs(User::factory()->create())->get($url)->assertNotFound();
});

test('status changes respect partial progress and reopen projects', function () {
    $task = $this->project;
    $result = $this->postJson(route('tasks.subtasks.store', $task), ['title' => 'Entwurf', 'status' => 'in_progress'])
        ->assertCreated()->assertJsonPath('data.subtasks.0.progress', 0)->assertJsonPath('data.subtasks.0.status', 'in_progress');
    $url = route('tasks.subtasks.update', [$task, $result->json('subtask_id')]);
    $this->patchJson($url, ['progress' => 46])->assertOk()->assertJsonPath('data.progress', 46);
    $this->patchJson($url, ['status' => 'in_progress'])->assertOk()->assertJsonPath('data.progress', 46);
    $this->patchJson($url, ['status' => 'pending', 'progress' => 10])->assertUnprocessable();
    $this->patchJson($url, ['status' => 'completed'])->assertOk()
        ->assertJsonPath('data.status', 'completed')->assertJsonPath('data.progress', 100);
    $this->patchJson($url, ['status' => 'in_progress'])->assertOk()
        ->assertJsonPath('data.status', 'in_progress')->assertJsonPath('data.subtasks.0.completed', false)
        ->assertJsonPath('data.subtasks.0.progress', 0);
    $this->patchJson($url, ['progress' => 100])->assertOk()->assertJsonPath('data.subtasks.0.status', 'completed');
    $this->patchJson($url, ['status' => 'pending'])->assertOk()->assertJsonPath('data.subtasks.0.status', 'pending');
    $this->patchJson($url, ['progress' => 30])->assertOk()->assertJsonPath('data.subtasks.0.status', 'in_progress');
});

test('project moves save position and status atomically and reject foreign or stale orders', function () {
    $task = $this->project;
    [$a,$b,$c] = TaskSubtask::factory()->count(3)->create(['task_id' => $task->id]);
    $foreign = TaskSubtask::factory()->create();
    $url = route('tasks.subtasks.update', [$task, $c]);
    foreach ([[$c->id, $a->id], [$a->id, $c->id, $foreign->id], [$b->id, $b->id, $c->id]] as $ids) {
        $this->patchJson($url, ['status' => 'completed', 'order_ids' => $ids])->assertUnprocessable();
        expect($c->refresh()->status)->toBe('pending');
    }
    $ids = [$c->id, $a->id, $b->id];
    $this->patchJson($url, ['status' => 'in_progress', 'order_ids' => $ids])->assertOk()
        ->assertJsonPath('data.subtasks.0.status', 'in_progress');
    expect($task->subtasks()->get()->modelKeys())->toBe($ids);
    $this->patchJson(route('tasks.update', $task), ['status' => 'completed'])->assertOk()
        ->assertJsonPath('data.subtasks.0.status', 'completed')->assertJsonPath('data.subtasks.2.status', 'completed');
});

test('project blocks list only owned projects and checkbox changes preserve planning and dependencies', function () {
    Task::factory()->create(['user_id' => $this->user->id]);
    TaskSubtask::factory()->create();
    $first = TaskSubtask::factory()->create(['task_id' => $this->project->id, 'position' => 1]);
    $next = TaskSubtask::factory()->create([
        'task_id' => $this->project->id, 'position' => 2,
        'start_date' => '2027-01-08', 'due_date' => '2027-01-12', 'estimated_minutes' => 45,
    ]);
    $next->dependencies()->attach($first->id);
    $this->getJson(route('tasks.index', ['filter' => 'projects']))->assertOk()
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $this->project->id)
        ->assertJsonPath('data.0.subtasks.1.is_blocked', true)
        ->assertJsonPath('data.0.subtasks.1.dependency_ids', [$first->id])
        ->assertJsonPath('data.0.subtasks.1.start_date', '2027-01-08')
        ->assertJsonMissingPath('data.0.subtasks.1.article_id')
        ->assertJsonMissingPath('data.0.subtasks.1.dependencies');
    $this->patchJson(route('tasks.subtasks.update', [$this->project, $next]), ['completed' => true])->assertUnprocessable();
    $this->patchJson(route('tasks.subtasks.update', [$this->project, $first]), ['completed' => true])
        ->assertOk()->assertJsonPath('data.subtasks.1.is_blocked', false);
    foreach ([true, false] as $completed) {
        $this->patchJson(route('tasks.subtasks.update', [$this->project, $next]), ['completed' => $completed])
            ->assertOk()->assertJsonPath('data.subtasks.1.completed', $completed)
            ->assertJsonPath('data.subtasks.1.dependency_ids', [$first->id])
            ->assertJsonPath('data.subtasks.1.start_date', '2027-01-08')
            ->assertJsonPath('data.subtasks.1.due_date', '2027-01-12')
            ->assertJsonPath('data.subtasks.1.estimated_minutes', 45);
    }
});
