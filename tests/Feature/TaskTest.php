<?php

use App\Models\Article;
use App\Models\InboxItem;
use App\Models\Task;
use App\Models\TaskTag;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->other = User::factory()->create();
    $this->actingAs($this->user);
});

test('tasks are personal and support checklist tags and dates', function () {
    $tag = TaskTag::factory()->create(['user_id' => $this->user->id]);
    $response = $this->postJson(route('tasks.store'), [
        'title' => 'Predigt', 'due_date' => '2026-12-27', 'due_time' => '10:00', 'timezone' => 'Europe/Vienna',
        'reminder_minutes' => 60, 'tag_ids' => [$tag->id], 'subtasks' => [['title' => 'Text lesen', 'completed' => false]],
    ])->assertCreated()->assertJsonPath('data.title', 'Predigt')->assertJsonCount(1, 'data.subtasks');
    $id = $response->json('data.id');
    $this->actingAs($this->other)->getJson(route('tasks.show', $id))->assertNotFound();
    $this->patchJson(route('tasks.update', $id), ['title' => 'Fremd'])->assertNotFound();
    $this->deleteJson(route('tasks.destroy', $id))->assertNotFound();
    $this->getJson(route('tasks.index'))->assertJsonCount(0, 'data');
    expect(Task::findOrFail($id)->remind_at->toIso8601String())->toBe('2026-12-27T08:00:00+00:00');
});

test('task validates ownership of workspace and tags', function () {
    $workspace = Workspace::query()->create(['name' => 'Privat', 'slug' => 'privat']);
    $tag = TaskTag::factory()->create(['user_id' => $this->other->id]);
    $this->postJson(route('tasks.store'), ['title' => 'Test', 'workspace_id' => $workspace->id])->assertUnprocessable();
    $this->postJson(route('tasks.store'), ['title' => 'Test', 'tag_ids' => [$tag->id]])->assertUnprocessable();
    $this->postJson(route('tasks.store'), ['title' => 'Test', 'reminder_minutes' => 5])->assertUnprocessable();
});

test('scheduled recurrence creates one next future task with reset checklist', function () {
    $this->travelTo(now()->setDate(2026, 12, 20)->setTime(12, 0));
    $task = Task::factory()->create(['user_id' => $this->user->id, 'due_date' => '2026-12-01', 'due_time' => '10:00', 'timezone' => 'UTC', 'recurrence_interval' => 'weekly', 'recurrence_basis' => 'schedule']);
    $task->subtasks()->create(['title' => 'Erledigt', 'completed' => true]);
    $this->patchJson(route('tasks.update', $task), ['status' => 'completed'])->assertOk();
    $next = Task::query()->where('previous_task_id', $task->id)->sole();
    expect($next->due_date->format('Y-m-d'))->toBe('2026-12-22')->and($next->subtasks->sole()->completed)->toBeFalse();
    $this->patchJson(route('tasks.update', $task), ['status' => 'pending'])->assertOk();
    $this->patchJson(route('tasks.update', $task), ['status' => 'completed'])->assertOk();
    expect(Task::query()->where('previous_task_id', $task->id)->count())->toBe(1);
});

test('reminders are delivered once to the personal inbox', function () {
    $task = Task::factory()->create(['user_id' => $this->user->id, 'remind_at' => now()->subMinute()]);
    $this->artisan('tasks:send-reminders')->assertSuccessful();
    $this->artisan('tasks:send-reminders')->assertSuccessful();
    $item = InboxItem::query()->where('recipient_id', $this->user->id)->sole();
    expect($item->workspace_id)->toBeNull()->and($item->type)->toBe('task_reminder')->and($item->payload['task_id'])->toBe($task->id);
});

test('attachments are private and downloadable by their owner', function () {
    Storage::fake('local');
    $task = Task::factory()->create(['user_id' => $this->user->id]);
    $id = $this->postJson(route('tasks.attachments.store', $task), ['file' => UploadedFile::fake()->create('file.txt', 1)])->assertCreated()->json('data.id');
    $this->get(route('tasks.attachments.show', [$task, $id]))->assertOk();
    $this->actingAs($this->other)->get(route('tasks.attachments.show', [$task, $id]))->assertNotFound();
});

test('completion based recurrence uses completion date and copies attachments', function () {
    Storage::fake('local');
    $this->travelTo(now()->setDate(2026, 12, 20)->setTime(12, 0));
    $task = Task::factory()->create(['user_id' => $this->user->id, 'due_date' => '2026-10-01', 'timezone' => 'UTC', 'recurrence_interval' => 'monthly', 'recurrence_basis' => 'completion']);
    $attachment = $task->attachments()->create(['path' => 'task-attachments/keep.txt', 'original_name' => 'keep.txt', 'mime_type' => 'text/plain', 'size' => 1]);
    Storage::disk('local')->put($attachment->path, 'x');
    $this->patchJson(route('tasks.update', $task), ['status' => 'completed'])->assertOk();
    $next = Task::query()->where('previous_task_id', $task->id)->sole();
    expect($next->due_date->format('Y-m-d'))->toBe('2027-01-20')->and($next->attachments)->toHaveCount(1);
    $this->deleteJson(route('tasks.attachments.destroy', [$task, $attachment]))->assertNoContent();
    Storage::disk('local')->assertExists('task-attachments/keep.txt');
});

test('completed tasks are not reminded and personal inbox links stay private', function () {
    $task = Task::factory()->create(['user_id' => $this->user->id, 'remind_at' => now()->subMinute()]);
    $completed = Task::factory()->create(['user_id' => $this->user->id, 'status' => 'completed', 'remind_at' => now()->subMinute()]);
    $this->artisan('tasks:send-reminders')->assertSuccessful();
    $item = InboxItem::query()->sole();
    $this->get(route('inbox.index', ['item' => $item->id]))->assertInertia(fn ($page) => $page->where('selected.task_id', $task->id)->where('selected.available', true));
    expect($completed->fresh()->reminded_at)->toBeNull();
    $task->delete();
    $this->get(route('inbox.index', ['item' => $item->id]))->assertInertia(fn ($page) => $page->where('selected.available', false)->where('selected.task_id', null));
});

test('linked pages are hidden after access is revoked', function () {
    $workspace = Workspace::query()->create(['name' => 'Wissen', 'slug' => 'wissen']);
    $workspace->members()->attach($this->user, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Seite']);
    $id = $this->postJson(route('tasks.store'), ['title' => 'Lesen', 'article_ids' => [$article->id]])->assertCreated()->assertJsonCount(1, 'data.articles')->json('data.id');
    $workspace->members()->detach($this->user);
    $this->getJson(route('tasks.show', $id))->assertOk()->assertJsonCount(0, 'data.articles');
    $this->postJson(route('tasks.store'), ['title' => 'Verboten', 'article_ids' => [$article->id]])->assertUnprocessable();
});

test('monthly fixed schedules retain the original day after a shorter month', function () {
    $this->travelTo(now()->setDate(2027, 1, 31)->setTime(12, 0));
    $id = $this->postJson(route('tasks.store'), ['title' => 'Monatlich', 'due_date' => '2027-01-31', 'due_time' => '10:00', 'timezone' => 'UTC', 'recurrence_interval' => 'monthly', 'recurrence_basis' => 'schedule'])->assertCreated()->json('data.id');
    $this->patchJson(route('tasks.update', $id), ['status' => 'completed'])->assertOk();
    $february = Task::query()->where('previous_task_id', $id)->sole();
    expect($february->due_date->format('Y-m-d'))->toBe('2027-02-28');
    $this->travelTo(now()->setDate(2027, 2, 28)->setTime(12, 0));
    $this->patchJson(route('tasks.update', $february), ['status' => 'completed'])->assertOk();
    expect(Task::query()->where('previous_task_id', $february->id)->sole()->due_date->format('Y-m-d'))->toBe('2027-03-31');
});

test('reminders react to rescheduling and removal', function () {
    $task = Task::factory()->create(['user_id' => $this->user->id, 'due_date' => '2027-01-10', 'timezone' => 'UTC', 'reminder_minutes' => 60, 'remind_at' => now()->subMinute()]);
    $this->patchJson(route('tasks.update', $task), ['reminder_minutes' => null])->assertOk();
    $this->artisan('tasks:send-reminders')->assertSuccessful();
    expect(InboxItem::query()->count())->toBe(0);
    $this->patchJson(route('tasks.update', $task), ['reminder_minutes' => 30])->assertOk();
    expect($task->fresh()->remind_at->format('Y-m-d H:i'))->toBe('2027-01-10 08:30');
});

test('tags are personal and task filters respect status and dates', function () {
    $tag = $this->postJson(route('task-tags.store'), ['name' => 'Theologie', 'color' => 'violet'])->assertCreated()->json('data.id');
    $this->postJson(route('task-tags.store'), ['name' => 'Theologie', 'color' => 'red'])->assertUnprocessable();
    $this->postJson(route('task-tags.store'), ['name' => 'Andere', 'color' => 'made-up'])->assertUnprocessable();
    $this->actingAs($this->other)->patchJson(route('task-tags.update', $tag), ['name' => 'Fremd', 'color' => 'blue'])->assertNotFound();
    $this->actingAs($this->user);
    Task::factory()->create(['user_id' => $this->user->id, 'due_date' => now()->toDateString()]);
    Task::factory()->create(['user_id' => $this->user->id, 'status' => 'completed']);
    $this->getJson(route('tasks.index', ['filter' => 'today']))->assertJsonCount(1, 'data');
    $this->getJson(route('tasks.index', ['filter' => 'completed']))->assertJsonCount(1, 'data');
    $this->getJson(route('tasks.index', ['filter' => 'planned']))->assertJsonCount(1, 'data');
    $this->getJson(route('tasks.index', ['timezone' => 'invalid']))->assertUnprocessable();
    $this->deleteJson(route('task-tags.destroy', $tag))->assertNoContent();
});

test('task reminders can be read in the inbox before opening the task', function () {
    $task = Task::factory()->create(['user_id' => $this->user->id, 'remind_at' => now()->subMinute()]);
    $this->artisan('tasks:send-reminders')->assertSuccessful();
    $item = InboxItem::query()->sole();
    $url = route('inbox.index', ['item' => $item->id]);

    $this->actingAs($this->other)->post(route('inbox.open', $item), ['open_in_inbox' => true])->assertNotFound();
    expect($item->fresh()->read_at)->toBeNull();

    $this->actingAs($this->user)->post(route('inbox.open', $item), ['open_in_inbox' => true])->assertRedirect($url);
    $this->get($url)->assertInertia(fn ($page) => $page
        ->where('selected.task_id', $task->id)
        ->where('selected.available', true)
        ->where('inboxUnreadCount', 0));
});

test('task reminders open the personal list with the relevant task selected', function () {
    $task = Task::factory()->create(['user_id' => $this->user->id, 'remind_at' => now()->subMinute()]);
    $this->artisan('tasks:send-reminders')->assertSuccessful();
    $item = InboxItem::query()->sole();
    $url = route('tasks.page', ['task' => $task->id]);
    $this->post(route('inbox.open', $item))->assertRedirect($url);
    $this->get($url)->assertInertia(fn ($page) => $page->component('tasks/index')->has('workspaces', $this->user->workspaces()->count()));
    $this->actingAs($this->other)->post(route('inbox.open', $item))->assertNotFound();
});

test('today includes overdue open tasks and can be limited to general tasks', function () {
    $workspace = Workspace::query()->create(['name' => 'Lesen', 'slug' => 'lesen']);
    $workspace->members()->attach($this->user, ['role' => 'viewer']);
    $task = Task::factory()->create(['user_id' => $this->user->id, 'due_date' => now()->subDay()]);
    Task::factory()->create(['user_id' => $this->user->id, 'due_date' => now(), 'workspace_id' => $workspace->id]);
    Task::factory()->create(['user_id' => $this->user->id, 'due_date' => now(), 'status' => 'completed']);
    $this->getJson(route('tasks.index', ['filter' => 'today', 'general' => 1]))->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $task->id);
    $this->getJson(route('tasks.index', ['filter' => 'open']))->assertJsonCount(2, 'data');
});

test('the task page picker and list enforce the same article permissions', function () {
    $workspace = Workspace::query()->create(['name' => 'Bücher', 'slug' => 'buecher']);
    $workspace->members()->attach($this->user, ['role' => 'viewer']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Buchbesprechung']);
    $url = route('tasks.search', ['q' => 'Buch']);
    $this->getJson($url)->assertJsonPath('data.0.id', $article->id);
    $this->postJson(route('tasks.store'), ['title' => 'Lesen', 'article_ids' => [$article->id]])->assertCreated();
    $this->getJson(route('tasks.index'))->assertJsonPath('data.0.articles.0.workspace.slug', 'buecher');
    $workspace->members()->detach($this->user);
    $this->getJson($url)->assertJsonCount(0, 'data');
    $this->getJson(route('tasks.index'))->assertJsonCount(0, 'data.0.articles');
});

test('early completion advances beyond the current occurrence and returns the successor', function () {
    $this->travelTo(now()->setDate(2027, 1, 1));
    $task = Task::factory()->create(['user_id' => $this->user->id, 'due_date' => '2027-01-15', 'recurrence_anchor_date' => '2027-01-08', 'recurrence_interval' => 'weekly', 'recurrence_basis' => 'schedule']);
    $this->patchJson(route('tasks.update', $task), ['status' => 'completed'])->assertOk()->assertJsonPath('next.due_date', '2027-01-22');
});

test('workspace widget lists only my open tasks in its workspace and allows viewers to add and complete their own tasks', function () {
    $workspace = Workspace::factory()->create(['name' => 'Team', 'slug' => 'team']);
    $another = Workspace::factory()->create(['name' => 'Büro', 'slug' => 'office']);
    $workspace->members()->attach([$this->user->id, $this->other->id], ['role' => 'viewer']);
    $another->members()->attach($this->user, ['role' => 'viewer']);
    Task::factory()->create(['user_id' => $this->other->id, 'workspace_id' => $workspace->id]);
    Task::factory()->create(['user_id' => $this->user->id, 'workspace_id' => $another->id]);
    Task::factory()->create(['user_id' => $this->user->id, 'workspace_id' => null]);

    $url = route('tasks.index', ['workspace_id' => $workspace->id, 'filter' => 'open']);
    $id = $this->postJson(route('tasks.store'), ['workspace_id' => $workspace->id, 'title' => 'Treffen planen', 'status' => 'pending'])
        ->assertCreated()->json('data.id');
    $this->getJson($url)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $id);
    $this->patchJson(route('tasks.update', $id), ['status' => 'completed'])->assertOk();
    $this->getJson($url)->assertOk()->assertJsonCount(0, 'data');
});

test('personal widget combines my open workspace and general tasks only', function () {
    $workspace = Workspace::factory()->create(['name' => 'Team', 'slug' => 'team']);
    $otherWorkspace = Workspace::factory()->create(['name' => 'Büro', 'slug' => 'office']);
    $this->user->workspaces()->attach([$workspace->id, $otherWorkspace->id], ['role' => 'viewer']);
    $mine = Task::factory()->state(['user_id' => $this->user->id]);
    $first = $mine->create(['workspace_id' => $workspace->id]);
    $second = $mine->create(['workspace_id' => $otherWorkspace->id, 'status' => 'in_progress']);
    $general = $mine->create(['workspace_id' => null]);
    $mine->create(['status' => 'completed']);
    Task::factory()->create(['user_id' => $this->other->id]);

    $response = $this->getJson(route('tasks.index', ['filter' => 'open']))->assertOk();
    expect($response->json('data.*.id'))->toEqualCanonicalizing([$first->id, $second->id, $general->id]);
});

test('sort choices persist per view and user independently', function () {
    $this->getJson(route('tasks.index'))->assertJsonPath('sorting.list', 'due')->assertJsonPath('sorting.kanban', 'due');
    foreach (['manual', 'due', 'title', 'created', 'completed'] as $sort) {
        $this->putJson(route('tasks.sorting'), ['view' => 'list', 'sort' => $sort])->assertOk();
    }
    $this->putJson(route('tasks.sorting'), ['view' => 'kanban', 'sort' => 'manual'])->assertOk();
    $this->putJson(route('tasks.sorting'), ['view' => 'list', 'sort' => 'invalid'])->assertUnprocessable();
    $this->getJson(route('tasks.index'))->assertJsonPath('sorting.list', 'completed')->assertJsonPath('sorting.kanban', 'manual');
    $this->actingAs($this->other)->getJson(route('tasks.index'))->assertJsonPath('sorting.list', 'due')->assertJsonPath('sorting.kanban', 'due');
});

test('manual moves preserve hidden slots and dates and are independent of kanban status changes', function () {
    [$a, $hidden, $b] = Task::factory()->count(3)->create(['user_id' => $this->user->id, 'due_date' => '2027-01-03']);
    $this->patchJson(route('tasks.update', $b), ['order' => ['view' => 'list', 'ids' => [$b->id, $a->id]]])
        ->assertOk()->assertJsonPath('data.list_position', $a->id)->assertJsonPath('positions.'.$a->id, $b->id);
    expect($hidden->refresh()->list_position)->toBeNull()->and($b->refresh()->kanban_position)->toBeNull();
    $this->patchJson(route('tasks.update', $hidden), ['status' => 'in_progress', 'order' => ['view' => 'kanban', 'ids' => [$hidden->id, $a->id]]])
        ->assertOk()->assertJsonPath('data.status', 'in_progress')->assertJsonPath('data.kanban_position', $a->id);
    expect($a->refresh()->list_position)->toBe($b->id)->and($a->kanban_position)->toBe($hidden->id)
        ->and($a->due_date->toDateString())->toBe('2027-01-03');
});

test('manual moves reject foreign or duplicate tasks and roll back invalid status changes', function () {
    [$a, $b] = Task::factory()->count(2)->create(['user_id' => $this->user->id]);
    $foreign = Task::factory()->create(['user_id' => $this->other->id]);
    foreach ([[$a->id, $foreign->id], [$a->id, $a->id]] as $ids) {
        $this->patchJson(route('tasks.update', $a), ['status' => 'completed', 'order' => ['view' => 'kanban', 'ids' => $ids]])->assertUnprocessable();
    }
    $this->patchJson(route('tasks.update', $a), ['status' => 'invalid', 'order' => ['view' => 'kanban', 'ids' => [$b->id, $a->id]]])->assertUnprocessable();
    expect($a->refresh()->status)->toBe('pending')->and($a->kanban_position)->toBeNull()->and($foreign->refresh()->kanban_position)->toBeNull();
});

test('completion date survives edits and resets on reopening and recurrence', function () {
    $task = Task::factory()->create(['user_id' => $this->user->id, 'due_date' => now()->toDateString(), 'recurrence_interval' => 'daily', 'recurrence_basis' => 'completion', 'list_position' => 10]);
    $this->freezeSecond();
    $completed = now()->toISOString();
    $this->patchJson(route('tasks.update', $task), ['status' => 'completed'])->assertOk()
        ->assertJsonPath('data.completed_at', $completed)->assertJsonPath('next.completed_at', null)->assertJsonPath('next.list_position', null);
    $this->travel(2)->hours();
    $this->patchJson(route('tasks.update', $task), ['title' => 'Neu'])->assertOk()->assertJsonPath('data.completed_at', $completed);
    $this->patchJson(route('tasks.update', $task), ['status' => 'pending'])->assertOk()->assertJsonPath('data.completed_at', null);
});

test('the archive uses personal completion cutoffs without changing completion dates', function () {
    $this->freezeTime();
    $old = Task::factory()->create(['user_id' => $this->user->id, 'status' => 'completed', 'completed_at' => now()->subDays(30)]);
    $recent = Task::factory()->create(['user_id' => $this->user->id, 'status' => 'completed', 'completed_at' => now()->subDays(8)]);
    $open = Task::factory()->create(['user_id' => $this->user->id]);
    $archive = route('tasks.index', ['filter' => 'archive']);
    $this->getJson(route('tasks.index'))->assertJsonCount(2, 'data');
    $this->getJson($archive)->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $old->id);
    $this->patchJson(route('tasks.archive.update', $open), ['archived' => true])->assertConflict();
    $this->putJson(route('tasks.archive.preferences'), ['task_archive_days' => 6])->assertUnprocessable();
    $this->putJson(route('tasks.archive.preferences'), ['task_archive_days' => 7])->assertNoContent();
    $this->getJson($archive)->assertJsonCount(2, 'data');
    $completed = $old->refresh()->getRawOriginal('completed_at');
    $this->patchJson(route('tasks.archive.update', $old), ['archived' => false])->assertNoContent();
    expect($old->refresh()->getRawOriginal('completed_at'))->toBe($completed);
    $this->getJson($archive)->assertJsonCount(1, 'data');
    $this->travel(7)->days();
    $this->getJson($archive)->assertJsonCount(2, 'data');
    $this->putJson(route('tasks.archive.preferences'), ['task_archive_days' => 0])->assertNoContent();
    $this->getJson($archive)->assertJsonCount(0, 'data');
    $this->patchJson(route('tasks.archive.update', $recent), ['archived' => true])->assertNoContent();
    $this->getJson($archive)->assertJsonCount(1, 'data');
    $this->patchJson(route('tasks.update', $recent), ['status' => 'pending'])->assertOk();
    $this->getJson($archive)->assertJsonCount(0, 'data');
});

test('archive search and filters apply before pagination', function () {
    $fields = ['user_id' => $this->user->id, 'status' => 'completed', 'completed_at' => now()->subDays(42)];
    $first = Task::factory()->create($fields);
    $first->subtasks()->create(['title' => 'Needle']);
    $tag = TaskTag::factory()->create(['user_id' => $this->user->id]);
    $first->tags()->attach($tag);
    Task::factory()->count(30)->create($fields);
    $url = route('tasks.index', ['filter' => 'archive']);
    Task::factory()->create(['user_id' => $this->user->id, 'due_date' => today()->subDay()]);
    Task::factory()->create(['user_id' => $this->user->id, 'due_date' => today()->addDay(), 'completed_at' => now(), 'status' => 'completed']);
    Task::factory()->create(['user_id' => $this->other->id]);
    $this->getJson($url)->assertJsonCount(30, 'data')->assertJsonPath('has_more', true)
        ->assertJsonPath('counts', ['all' => 1, 'today' => 1, 'planned' => 1, 'completed' => 1, 'archive' => 31]);
    $this->getJson($url.'&view=kanban')->assertJsonPath('counts', ['all' => 2, 'today' => 1, 'planned' => 2, 'completed' => 1, 'archive' => 31]);
    $this->getJson($url.'&page=2')->assertJsonCount(1, 'data')->assertJsonPath('has_more', false);
    $this->getJson($url.'&q=needle&general=1&tag='.$tag->id)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $first->id)->assertJsonPath('counts.archive', 1)->assertJsonPath('counts.all', 0);
    $this->getJson($url.'&workspace_id=123')->assertJsonCount(0, 'data');
});

test('clearing the archive protects other owners, future occurrences and shared files', function () {
    Storage::fake('local');
    $task = Task::factory()->create(['user_id' => $this->user->id, 'due_date' => today(), 'recurrence_interval' => 'daily', 'recurrence_basis' => 'completion']);
    $task->attachments()->create(['path' => 'keep.txt', 'original_name' => 'keep.txt', 'mime_type' => 'text/plain', 'size' => 1]);
    Storage::disk('local')->put('keep.txt', 'x');
    $this->patchJson(route('tasks.update', $task), ['status' => 'completed'])->assertOk();
    $this->patchJson(route('tasks.archive.update', $task), ['archived' => true])->assertNoContent();
    $other = Task::factory()->create(['user_id' => $this->other->id, 'status' => 'completed', 'archived_at' => now()]);
    $this->patchJson(route('tasks.archive.update', $other), ['archived' => false])->assertNotFound();
    $this->deleteJson(route('tasks.archive.clear'))->assertUnprocessable();
    $this->deleteJson(route('tasks.archive.clear'), ['confirmed' => true])->assertNoContent();
    $this->assertModelMissing($task);
    $this->assertModelExists($other);
    expect(Task::where('user_id', $this->user->id)->sole()->status)->toBe('pending');
    Storage::disk('local')->assertExists('keep.txt');
});
