<?php

use App\Models\Article;
use App\Models\InboxItem;
use App\Models\User;
use App\Models\Workspace;
use Carbon\CarbonImmutable;

beforeEach(function () {
    $this->travelTo(CarbonImmutable::parse('2027-03-28 21:59:00 UTC'));
    $this->workspace = Workspace::factory()->create(['name' => 'Team', 'slug' => 'team']);
    $this->user = User::factory()->create();
    $this->other = User::factory()->create();
    $this->workspace->members()->attach([$this->user->id, $this->other->id], ['role' => 'viewer']);
    $this->article = Article::factory()->create(['workspace_id' => $this->workspace->id, 'title' => 'Lesen']);
    $this->url = route('articles.reminder.update', [$this->workspace, $this->article]);
    $this->calendar = route('calendar.entries', ['start' => '2027-03-29', 'end' => '2027-03-30', 'timezone' => 'Europe/Vienna']);
    $this->date = ['date' => '2027-03-29', 'timezone' => 'Europe/Vienna'];
    $this->actingAs($this->user);
});

test('personal reminders appear as linked all-day entries and reach the inbox once at local midnight', function () {
    $this->putJson($this->url, $this->date)->assertOk();
    $this->getJson($this->url)->assertJsonPath('date', '2027-03-29');
    $this->getJson($this->calendar)->assertOk()->assertJsonCount(1, 'entries')->assertJsonFragment([
        'title' => 'Erinnerung · Lesen', 'start' => '2027-03-29', 'end' => '2027-03-30', 'allDay' => true,
        'url' => route('articles.show', [$this->workspace, $this->article], false),
    ]);
    $this->getJson(route('calendar.entries', ['start' => '2027-03-01', 'end' => '2027-03-29']))->assertJsonCount(0, 'entries');
    $this->artisan('articles:send-reminders')->assertSuccessful();
    expect(InboxItem::count())->toBe(0);
    $this->travel(1)->minute();
    $this->artisan('articles:send-reminders')->assertSuccessful();
    $this->putJson($this->url, $this->date)->assertOk();
    $this->artisan('articles:send-reminders')->assertSuccessful();
    $item = InboxItem::query()->sole();
    expect($item->recipient_id)->toBe($this->user->id)->and($item->article_id)->toBe($this->article->id);
    $inbox = route('inbox.index', ['item' => $item->id]);
    $this->get($inbox)->assertInertia(fn ($page) => $page->where('selected.type', 'article_reminder')->where('selected.title', 'Lesen')->where('selected.available', true));
    $this->actingAs($this->other)->get($inbox)->assertNotFound();
    $this->getJson($this->url)->assertJsonPath('date', null);
    $this->getJson($this->calendar)->assertJsonCount(0, 'entries');
    $this->workspace->members()->detach($this->user);
    $this->actingAs($this->user)->get($inbox)->assertInertia(fn ($page) => $page->where('selected.available', false)->where('selected.title', null));
    $this->getJson($this->calendar)->assertJsonCount(0, 'entries');
});

test('rescheduling and clearing a reminder never changes another users reminder', function () {
    $this->putJson($this->url, $this->date)->assertOk();
    $this->actingAs($this->other)->putJson($this->url, $this->date)->assertOk();
    $this->actingAs($this->user)->putJson($this->url, ['date' => '2027-03-31', 'timezone' => 'UTC'])->assertOk();
    $this->getJson($this->calendar)->assertJsonCount(0, 'entries');
    $this->putJson($this->url, ['date' => null])->assertOk();
    $this->travel(4)->days();
    $this->artisan('articles:send-reminders')->assertSuccessful();
    expect(InboxItem::query()->sole()->recipient_id)->toBe($this->other->id);
});

test('deleted pages and revoked access prevent reminder delivery', function (bool $delete) {
    $this->putJson($this->url, $this->date)->assertOk();
    if ($delete) {
        $this->article->delete();
    } else {
        $this->workspace->members()->detach($this->user);
        $this->getJson($this->url)->assertForbidden();
        $this->putJson($this->url, $this->date)->assertForbidden();
    }
    $this->getJson($this->calendar)->assertJsonCount(0, 'entries');
    $this->travel(1)->day();
    $this->artisan('articles:send-reminders')->assertSuccessful();
    expect(InboxItem::count())->toBe(0);
})->with([true, false]);

test('only normal pages support reminders and invalid ranges and dates are rejected', function () {
    $this->putJson($this->url, ['date' => '2027-03-27', 'timezone' => 'UTC'])->assertUnprocessable();
    $this->putJson($this->url, ['date' => '2027-03-31', 'timezone' => 'invalid'])->assertUnprocessable();
    $this->getJson(route('calendar.entries', ['start' => '2027-01-01', 'end' => '2029-01-01']))->assertUnprocessable();
    $this->getJson(route('calendar.entries', ['start' => '2027-01-01', 'end' => '2027-01-01']))->assertUnprocessable();
    $this->article->forceFill(['is_template' => true])->save();
    $this->putJson($this->url, $this->date)->assertNotFound();
    $collection = $this->workspace->collections()->create(['name' => 'Berge']);
    $this->article->forceFill(['is_template' => false, 'collection_id' => $collection->id])->save();
    $this->putJson($this->url, $this->date)->assertNotFound();
});
