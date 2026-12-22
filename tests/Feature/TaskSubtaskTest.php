<?php

use App\Models\Article;
use App\Models\Task;
use App\Models\TaskSubtask;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->task = Task::factory()->create(['user_id' => $this->user->id]);
    $this->actingAs($this->user);
});

test('checklist edits preserve identity planning and fractional progress', function () {
    $task = $this->task;
    $first = $this->postJson(route('tasks.subtasks.store', $task), [
        'title' => 'Plan', 'progress' => 35, 'estimated_minutes' => 90,
        'start_date' => '2027-01-15', 'due_date' => '2027-01-18',
    ])->assertCreated()->assertJsonPath('data.progress', 35)->json('subtask_id');
    $started = TaskSubtask::findOrFail($first)->started_at;
    expect($started)->not->toBeNull();
    $this->travel(2)->hours();
    $this->patchJson(route('tasks.update', $task), ['subtasks' => [
        ['title' => 'Neu', 'completed' => false],
        ['title' => 'Umbenannt', 'id' => $first, 'completed' => false],
    ]])->assertOk()->assertJsonPath('data.progress', 17.5)
        ->assertJsonPath('data.subtasks.1.id', $first)->assertJsonPath('data.subtasks.1.progress', 35)
        ->assertJsonPath('data.subtasks.1.estimated_minutes', 90)->assertJsonPath('data.subtasks.1.due_date', '2027-01-18');
    $this->patchJson(route('tasks.subtasks.update', [$task, $first]), ['completed' => true])
        ->assertOk()->assertJsonPath('data.progress', 50)->assertJsonPath('data.status', 'pending');
    $item = TaskSubtask::findOrFail($first);
    expect($item->started_at->eq($started))->toBeTrue()->and($item->completed_at->isToday())->toBeTrue();
    $this->patchJson(route('tasks.subtasks.update', [$task, $first]), ['completed' => false])
        ->assertOk()->assertJsonPath('data.subtasks.1.progress', 0)->assertJsonPath('data.subtasks.1.completed_at', null);
});

test('partial edits validate the resulting date range, effort and progress', function () {
    $item = TaskSubtask::factory()->create(['task_id' => $this->task->id, 'start_date' => '2027-01-15']);
    foreach ([['due_date' => '2027-01-02'], ['estimated_minutes' => -5], ['progress' => 101],
        ['progress' => 10, 'completed' => true], ['progress' => -1]] as $data) {
        $this->patchJson(route('tasks.subtasks.update', [$this->task, $item]), $data)->assertUnprocessable();
    }
    expect($item->refresh()->progress)->toBe(0)->and($item->due_date)->toBeNull();
});

test('multiple dependencies allow partial progress and cycles and cross-task references are rejected atomically', function () {
    $task = $this->task;
    [$a, $b, $c] = TaskSubtask::factory()->count(3)->create(['task_id' => $task->id]);
    $foreign = TaskSubtask::factory()->create();
    $this->patchJson(route('tasks.subtasks.update', [$task, $b]), ['dependency_ids' => [$a->id]])->assertOk();
    $this->patchJson(route('tasks.subtasks.update', [$task, $c]), ['dependency_ids' => [$a->id, $b->id], 'progress' => 25])
        ->assertOk()->assertJsonPath('data.subtasks.2.is_blocked', true)->assertJsonCount(2, 'data.subtasks.2.dependency_ids');
    foreach ([[$c->id], [$a->id], [$b->id, $b->id], [$foreign->id]] as $ids) {
        $this->patchJson(route('tasks.subtasks.update', [$task, $a]), ['dependency_ids' => $ids, 'progress' => 80])
            ->assertUnprocessable()->assertJsonValidationErrors(count($ids) === 2 ? 'dependency_ids.0' : 'dependency_ids');
    }
    expect($a->refresh()->progress)->toBe(0);
    $this->patchJson(route('tasks.subtasks.update', [$task, $a]), ['completed' => true])
        ->assertOk()->assertJsonPath('data.subtasks.1.is_blocked', false)->assertJsonPath('data.subtasks.2.is_blocked', true);
    $this->deleteJson(route('tasks.subtasks.destroy', [$task, $b]))->assertOk()
        ->assertJsonPath('data.subtasks.1.dependency_ids', [$a->id])->assertJsonPath('data.subtasks.1.is_blocked', false);
});

test('subtask pages are private, independent of parent links and hidden on loss of access', function () {
    $workspace = Workspace::query()->create(['name' => 'Lesen', 'slug' => 'lesen']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Geheim']);
    $url = route('tasks.subtasks.store', $this->task);
    $data = ['title' => 'Material', 'article_id' => $article->id];
    $this->postJson($url, $data)->assertUnprocessable();
    $workspace->members()->attach($this->user, ['role' => 'viewer']);
    $this->postJson($url, $data)->assertCreated()->assertJsonPath('data.subtasks.0.article.title', 'Geheim')
        ->assertJsonCount(0, 'data.articles');
    $workspace->members()->detach($this->user);
    $this->getJson(route('tasks.show', $this->task))->assertOk()->assertJsonPath('data.subtasks.0.article', null)
        ->assertJsonPath('data.subtasks.0.article_id', null);
    $workspace->members()->attach($this->user, ['role' => 'viewer']);
    $article->delete();
    $this->getJson(route('tasks.show', $this->task))->assertOk()->assertJsonPath('data.subtasks.0.article', null);
    $article->forceDelete();
    expect($this->task->subtasks()->sole()->article_id)->toBeNull();
});

test('subtask mutations and uploads cannot cross task or owner boundaries', function () {
    Storage::fake('local');
    $task = $this->task;
    $foreign = TaskSubtask::factory()->create();
    $this->patchJson(route('tasks.subtasks.update', [$task, $foreign]), ['title' => 'Anders'])->assertNotFound();
    $this->deleteJson(route('tasks.subtasks.destroy', [$foreign->task_id, $foreign]))->assertNotFound();
    $this->postJson(route('tasks.subtasks.store', $foreign->task_id), ['title' => 'Fremd'])->assertNotFound();
    $this->patchJson(route('tasks.update', $task), ['subtasks' => [
        ['id' => $foreign->id, 'title' => 'Fremd', 'completed' => true],
    ]])->assertUnprocessable();
    $this->postJson(route('tasks.attachments.store', $task), ['file' => UploadedFile::fake()->create('a.txt', 1),
        'subtask_id' => $foreign->id])->assertNotFound();
    expect(Storage::disk('local')->allFiles())->toBeEmpty();
});

test('manual completion finishes the checklist and new work reopens the task', function () {
    $task = $this->task;
    TaskSubtask::factory()->count(2)->create(['task_id' => $task->id]);
    $this->patchJson(route('tasks.update', $task), ['status' => 'completed'])
        ->assertOk()->assertJsonPath('data.progress', 100)->assertJsonPath('data.subtasks.0.completed', true);
    $this->postJson(route('tasks.subtasks.store', $task), ['title' => 'Nachtrag'])
        ->assertCreated()->assertJsonPath('data.status', 'in_progress')->assertJsonPath('data.completed_at', null);
});

test('automatic completion copies the dependency graph, schedule, page and shared files only once', function () {
    Storage::fake('local');
    $this->travelTo(now()->setDate(2027, 1, 31)->setTime(12, 0));
    $task = $this->task;
    $task->update(['due_date' => '2027-01-31', 'recurrence_interval' => 'monthly', 'recurrence_basis' => 'schedule']);
    $workspace = Workspace::query()->create(['name' => 'Lesen', 'slug' => 'lesen']);
    $workspace->members()->attach($this->user, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Notizen']);
    $first = $this->postJson(route('tasks.subtasks.store', $task), ['title' => 'Lesen', 'start_date' => '2027-01-28',
        'due_date' => '2027-01-29', 'article_id' => $article->id, 'color' => 'teal', 'estimated_minutes' => 60])->assertCreated()->json('subtask_id');
    $last = $this->postJson(route('tasks.subtasks.store', $task), ['title' => 'Schreiben', 'dependency_ids' => [$first]])
        ->assertCreated()->json('subtask_id');
    $file = $this->postJson(route('tasks.attachments.store', $task), ['subtask_id' => $first, 'file' => UploadedFile::fake()->create('quelle.pdf', 1)])
        ->assertCreated()->assertJsonMissingPath('data.path')->json('data.id');
    $path = $task->allAttachments()->sole()->path;
    $this->get(route('tasks.attachments.show', [$task, $file]))->assertDownload('quelle.pdf');
    $this->patchJson(route('tasks.subtasks.update', [$task, $first]), ['completed' => true])->assertOk()
        ->assertJsonCount(0, 'data.attachments')->assertJsonCount(1, 'data.subtasks.0.attachments');
    $result = $this->patchJson(route('tasks.subtasks.update', [$task, $last]), ['progress' => 100])
        ->assertOk()->assertJsonPath('data.status', 'completed')->assertJsonPath('data.progress', 100)
        ->assertJsonPath('next.due_date', '2027-02-28')->assertJsonPath('next.progress', 0)
        ->assertJsonPath('next.subtasks.0.color', 'teal')->assertJsonPath('next.subtasks.0.article.title', 'Notizen')->assertJsonPath('next.subtasks.0.estimated_minutes', 60)
        ->assertJsonPath('next.subtasks.0.start_date', '2027-02-25')->assertJsonPath('next.subtasks.0.due_date', '2027-02-26')
        ->assertJsonPath('next.subtasks.0.started_at', null)->assertJsonPath('next.subtasks.0.completed_at', null)
        ->assertJsonPath('next.subtasks.1.is_blocked', true)->assertJsonCount(0, 'next.attachments')
        ->assertJsonPath('next.subtasks.0.attachments.0.original_name', 'quelle.pdf');
    $newFirst = $result->json('next.subtasks.0.id');
    expect($newFirst)->not->toBe($first);
    $result->assertJsonPath('next.subtasks.1.dependency_ids', [$newFirst]);
    $this->patchJson(route('tasks.subtasks.update', [$task, $last]), ['progress' => 75])
        ->assertOk()->assertJsonPath('data.status', 'in_progress')->assertJsonPath('data.completed_at', null);
    $this->patchJson(route('tasks.subtasks.update', [$task, $last]), ['completed' => true])->assertOk();
    expect(Task::where('previous_task_id', $task->id)->count())->toBe(1);
    $this->deleteJson(route('tasks.subtasks.destroy', [$task, $first]))->assertOk();
    Storage::disk('local')->assertExists($path);
    $this->deleteJson(route('tasks.destroy', $result->json('next.id')))->assertNoContent();
    Storage::disk('local')->assertMissing($path);
});

test('removing subtask material respects transaction rollback and file ownership', function () {
    Storage::fake('local');
    $task = $this->task;
    $item = TaskSubtask::factory()->create(['task_id' => $task->id]);
    foreach (['a.txt', 'b.txt'] as $name) {
        $this->postJson(route('tasks.attachments.store', $task), [
            'subtask_id' => $item->id, 'file' => UploadedFile::fake()->create($name, 1),
        ])->assertCreated();
    }
    [$a, $b] = $item->attachments()->orderBy('id')->get();
    $this->actingAs(User::factory()->create())->deleteJson(route('tasks.attachments.destroy', [$task, $a]))->assertNotFound();
    $this->actingAs($this->user)->deleteJson(route('tasks.attachments.destroy', [$task, $a]))->assertNoContent();
    Storage::disk('local')->assertMissing($a->path);
    DB::beginTransaction();
    try {
        $this->deleteJson(route('tasks.subtasks.destroy', [$task, $item]))->assertOk();
        Storage::disk('local')->assertExists($b->path);
    } finally {
        DB::rollBack();
    }
    expect($item->attachments()->count())->toBe(1);
    $this->patchJson(route('tasks.update', $task), ['subtasks' => []])->assertOk();
    Storage::disk('local')->assertMissing($b->path);
});

test('compact responses hide detail fields and stale edits cannot replace the checklist', function () {
    $task = $this->task;
    $item = TaskSubtask::factory()->create(['task_id' => $task->id]);
    $this->getJson(route('tasks.index'))->assertOk()
        ->assertJsonMissingPath('data.0.subtasks.0.attachments')->assertJsonMissingPath('data.0.subtasks.0.article_id');
    $this->patchJson(route('tasks.update', $task), ['subtasks' => [['title' => 'Alt', 'completed' => false]]])->assertUnprocessable();
    $this->deleteJson(route('tasks.subtasks.destroy', [$task, $item]))->assertOk();
    $this->patchJson(route('tasks.subtasks.update', [$task, $item]), ['title' => 'Alt'])->assertNotFound();
    expect($task->subtasks()->count())->toBe(0);
});

test('migration preserves existing checklist ids and does not invent historical timestamps', function () {
    if (DB::getDriverName() !== 'sqlite') {
        $this->markTestSkipped('Migration round trip uses transactional SQLite DDL.');
    }
    $migration = require database_path('migrations/2026_12_21_071359_extend_task_subtasks_with_planning_and_material.php');
    $migration->down();
    $rows = [];
    foreach ([true, false] as $completed) {
        $rows[] = DB::table('task_subtasks')->insertGetId(['task_id' => $this->task->id, 'title' => 'Bestand', 'completed' => $completed]);
    }
    $migration->up();
    $items = $this->task->subtasks()->get();
    expect($items->modelKeys())->toBe($rows)->and($items->pluck('progress')->all())->toBe([100, 0])
        ->and($items->first()->started_at)->toBeNull()->and($items->first()->completed_at)->toBeNull();
});

test('subtask colors use the picker palette, survive scheduling and can be cleared', function () {
    $subtask = TaskSubtask::factory()->create(['task_id' => $this->task->id]);
    $url = route('tasks.subtasks.update', [$this->task, $subtask]);
    $this->patchJson($url, ['color' => 'violet'])->assertOk()->assertJsonPath('data.subtasks.0.color', 'violet');
    $this->patchJson($url, ['color' => '#000000'])->assertUnprocessable()->assertJsonValidationErrors('color');
    $this->patchJson($url, ['start_date' => '2027-01-03', 'due_date' => '2027-01-07'])->assertOk();
    $this->getJson(route('tasks.index', ['filter' => 'projects']))->assertOk()->assertJsonPath('data.0.subtasks.0.color', 'violet');
    $this->patchJson($url, ['color' => null])->assertOk()->assertJsonPath('data.subtasks.0.color', null)
        ->assertJsonPath('data.subtasks.0.due_date', '2027-01-07');
});

test('open predecessors prevent every completion path until all are done', function () {
    $task = $this->task;
    [$first, $last] = TaskSubtask::factory()->count(2)->create(['task_id' => $task->id]);
    $last->dependencies()->attach($first->id);
    $url = route('tasks.subtasks.update', [$task, $last]);
    $this->getJson(route('tasks.index'))->assertOk()->assertJsonPath('data.0.subtasks.1.is_blocked', true);
    $this->patchJson($url, ['progress' => 99])->assertOk();
    foreach ([['completed' => true], ['status' => 'completed', 'order_ids' => [$last->id, $first->id]], ['progress' => 100]] as $change) {
        $this->patchJson($url, $change)->assertUnprocessable()->assertJsonValidationErrors('completed');
    }
    $this->postJson(route('tasks.subtasks.store', $task), ['title' => 'Blocked', 'dependency_ids' => [$first->id], 'completed' => true])->assertUnprocessable();
    $this->patchJson(route('tasks.update', $task), ['status' => 'completed'])->assertUnprocessable();
    $checklist = [
        ['id' => $first->id, 'title' => 'A', 'completed' => false],
        ['id' => $last->id, 'title' => 'B', 'completed' => true],
    ];
    $this->patchJson(route('tasks.update', $task), ['subtasks' => $checklist])->assertUnprocessable();
    expect($task->subtasks()->count())->toBe(2)->and($last->refresh()->progress)->toBe(99)->and($last->completed_at)->toBeNull();
    $firstUrl = route('tasks.subtasks.update', [$task, $first]);
    $this->patchJson($firstUrl, ['completed' => true])->assertOk();
    $this->patchJson(route('tasks.update', $task), ['subtasks' => $checklist])->assertUnprocessable();
    $this->patchJson($url, ['completed' => true])->assertOk()->assertJsonPath('data.status', 'completed');
    $this->patchJson($firstUrl, ['completed' => false])->assertOk()->assertJsonPath('data.subtasks.1.completed', true);
    $this->patchJson($url, ['completed' => false])->assertOk();
    $this->patchJson($url, ['completed' => true])->assertUnprocessable();
});

test('blocked subtasks keep the same validation field in both languages', function (string $locale, string $message) {
    $this->user->forceFill(['locale' => $locale])->save();
    [$first, $last] = TaskSubtask::factory()->count(2)->create(['task_id' => $this->task->id]);
    $last->dependencies()->attach($first->id);

    $this->patchJson(route('tasks.subtasks.update', [$this->task, $last]), ['status' => 'completed'])
        ->assertUnprocessable()
        ->assertJsonPath('errors.completed.0', $message);
    expect($last->refresh()->status)->not->toBe('completed');
})->with([
    ['de', 'Schließe zuerst alle offenen Vorgänger ab.'],
    ['en', 'Complete all unfinished predecessors first.'],
]);
