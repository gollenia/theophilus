<?php

use App\Models\Article;
use App\Models\ArticleShare;
use App\Models\GoogleCalendarConnection;
use App\Models\User;
use App\Models\Workspace;
use App\Services\GoogleCalendar;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    config(['services.google_calendar.client_id' => 'client-id', 'services.google_calendar.client_secret' => 'client-secret', 'app.url' => 'https://theophilus.example']);
    $this->user = User::factory()->create();
});

test('oauth connection uses state and pkce and stores tokens encrypted per user', function () {
    Http::fake(['oauth2.googleapis.com/token' => Http::response(['access_token' => 'private-access', 'refresh_token' => 'private-refresh', 'expires_in' => 3600, 'scope' => implode(' ', GoogleCalendar::SCOPES)])]);
    $response = $this->actingAs($this->user)->get(route('settings.google-calendar.connect'));
    $response->assertRedirect();
    parse_str(parse_url($response->headers->get('Location'), PHP_URL_QUERY), $query);
    $pending = session('google_calendar_oauth');
    expect($query['state'])->toBe($pending['state'])->and($query['code_challenge_method'])->toBe('S256')
        ->and($query['redirect_uri'])->toBe('https://theophilus.example/settings/google-calendar/callback');
    $this->get(route('settings.google-calendar.callback', ['state' => $query['state'], 'code' => 'valid-code']))->assertRedirect(route('settings.google-calendar.index'));
    $connection = GoogleCalendarConnection::query()->where('user_id', $this->user->id)->sole();
    expect($connection->access_token)->toBe('private-access')->and($connection->refresh_token)->toBe('private-refresh')
        ->and(DB::table('google_calendar_connections')->where('id', $connection->id)->value('access_token'))->not->toBe('private-access');
    Http::assertSent(fn ($request) => $request->url() === 'https://oauth2.googleapis.com/token' && $request['code_verifier'] === $pending['verifier']);
    $this->get(route('settings.google-calendar.callback', ['state' => $query['state'], 'code' => 'valid-code']))->assertForbidden();
});

test('oauth rejects invalid state and does not replace an existing connection on incomplete consent', function () {
    $connection = GoogleCalendarConnection::factory()->create(['user_id' => $this->user->id]);
    $this->actingAs($this->user)->get(route('settings.google-calendar.connect'));
    $this->get(route('settings.google-calendar.callback', ['state' => 'wrong', 'code' => 'code']))->assertForbidden();
    $this->get(route('settings.google-calendar.connect'));
    $state = session('google_calendar_oauth.state');
    Http::fake(['oauth2.googleapis.com/token' => Http::response(['access_token' => 'another-account', 'expires_in' => 3600])]);
    $this->get(route('settings.google-calendar.callback', ['state' => $state, 'code' => 'code']))->assertSessionHasErrors('google_calendar');
    expect($connection->fresh()->refresh_token)->toBe('test-refresh-token');
});

test('calendar list loads all pages and refreshes expired tokens', function () {
    $connection = GoogleCalendarConnection::factory()->create(['user_id' => $this->user->id, 'expires_at' => now()->subMinute()]);
    Http::fake([
        'oauth2.googleapis.com/token' => Http::response(['access_token' => 'refreshed', 'expires_in' => 3600]),
        '*calendarList*' => Http::sequence()->push(['items' => [['id' => 'one', 'summary' => 'Privat', 'accessRole' => 'owner']], 'nextPageToken' => 'next'])->push(['items' => [['id' => 'two', 'summary' => 'Lesen', 'accessRole' => 'reader']]]),
    ]);
    $this->actingAs($this->user)->getJson(route('google-calendar.calendars'))->assertOk()
        ->assertJsonPath('calendars.0.writable', true)->assertJsonPath('calendars.1.writable', false);
    expect($connection->fresh()->access_token)->toBe('refreshed');
    Http::assertSent(fn ($request) => str_contains($request->url(), 'calendarList') && $request->hasHeader('Authorization', 'Bearer refreshed'));
});

test('creating a calendar event checks write access and sends the selected time zone', function () {
    GoogleCalendarConnection::factory()->create(['user_id' => $this->user->id]);
    Http::fake([
        '*calendarList*' => Http::response(['items' => [['id' => 'team@example.com', 'summary' => 'Team', 'accessRole' => 'writer'], ['id' => 'readonly', 'accessRole' => 'reader']]]),
        '*calendar/v3/calendars/*/events' => Http::response(['id' => 'new-event'], 200),
    ]);
    $data = ['calendar_id' => 'team@example.com', 'title' => 'Besprechung', 'start' => '2026-07-14T09:00', 'end' => '2026-07-14T10:00', 'timezone' => 'Europe/Vienna', 'location' => 'Wien', 'description' => 'Hallo'];
    $this->actingAs($this->user)->postJson(route('google-calendar.store'), $data)->assertCreated()->assertJsonPath('id', 'new-event');
    Http::assertSent(fn ($request) => str_contains($request->url(), 'team%40example.com/events') && $request['start']['dateTime'] === '2026-07-14T09:00:00+02:00' && $request['start']['timeZone'] === 'Europe/Vienna');
    $this->postJson(route('google-calendar.store'), [...$data, 'calendar_id' => 'readonly'])->assertForbidden();
    $this->postJson(route('google-calendar.store'), [...$data, 'end' => '2026-07-14T08:00'])->assertUnprocessable();
    $this->postJson(route('google-calendar.store'), [...$data, 'start' => '2026-03-29T02:30', 'end' => '2026-03-29T04:00'])->assertUnprocessable();
});

test('events and connection status are isolated by user', function () {
    $other = User::factory()->create();
    GoogleCalendarConnection::factory()->create(['user_id' => $other->id]);
    $this->actingAs($this->user)->get(route('google-calendar.index'))->assertInertia(fn ($page) => $page->where('googleCalendarConnected', false));
    $this->getJson(route('google-calendar.calendars'))->assertUnprocessable();
    $this->postJson(route('google-calendar.store'), ['calendar_id' => 'primary', 'title' => 'X', 'start' => '2026-07-14T09:00', 'end' => '2026-07-14T10:00', 'timezone' => 'Europe/Vienna'])->assertUnprocessable();
});

test('calendar events are fetched for the requested range and disconnect only removes own credentials', function () {
    $connection = GoogleCalendarConnection::factory()->create(['user_id' => $this->user->id]);
    $other = GoogleCalendarConnection::factory()->create();
    Http::fake(['*calendar/v3/calendars/*/events*' => Http::response(['items' => [['id' => 'event-1', 'summary' => 'Termin']]]), 'oauth2.googleapis.com/revoke' => Http::response()]);
    $this->actingAs($this->user)->getJson(route('google-calendar.events', ['calendar_id' => 'one', 'start' => '2026-07-01T00:00:00Z', 'end' => '2026-08-01T00:00:00Z']))->assertOk()->assertJsonPath('events.0.id', 'event-1');
    $this->delete(route('settings.google-calendar.disconnect'))->assertStatus(303)->assertRedirect(route('settings.google-calendar.index'));
    $this->assertModelMissing($connection);
    $this->assertModelExists($other);
});

test('disconnecting from the settings dialog returns no content without a redirect', function () {
    $connection = GoogleCalendarConnection::factory()->create(['user_id' => $this->user->id]);
    $other = GoogleCalendarConnection::factory()->create();
    Http::fake(['oauth2.googleapis.com/revoke' => Http::response()]);

    $this->actingAs($this->user)->deleteJson(route('settings.google-calendar.disconnect'))->assertNoContent();

    $this->assertModelMissing($connection);
    $this->assertModelExists($other);
    Http::assertSentCount(1);
});

test('a failed event request is not retried and does not expose upstream details', function () {
    GoogleCalendarConnection::factory()->create(['user_id' => $this->user->id]);
    Http::fake([
        '*calendarList*' => Http::response(['items' => [['id' => 'primary', 'accessRole' => 'owner']]]),
        '*calendar/v3/calendars/*/events' => Http::response(['error' => 'private upstream details'], 503),
    ]);
    $this->actingAs($this->user)->postJson(route('google-calendar.store'), [
        'calendar_id' => 'primary', 'title' => 'Termin', 'start' => '2026-07-14T09:00', 'end' => '2026-07-14T10:00', 'timezone' => 'Europe/Vienna',
    ])->assertUnprocessable()->assertDontSee('private upstream details');
    Http::assertSentCount(2);
});

test('calendar reads limit the requested range and do not reveal tokens', function () {
    GoogleCalendarConnection::factory()->create(['user_id' => $this->user->id, 'access_token' => 'secret-access', 'refresh_token' => 'secret-refresh']);
    $this->actingAs($this->user)->get(route('settings.google-calendar.index'))->assertOk()->assertDontSee('secret-access')->assertDontSee('secret-refresh');
    $this->getJson(route('google-calendar.events', ['calendar_id' => 'primary', 'start' => '2026-01-01T00:00:00Z', 'end' => '2028-01-01T00:00:00Z']))->assertUnprocessable();
});

test('loads the next events without an end date and follows incomplete pages', function () {
    $this->travelTo('2026-07-14 08:00:00');
    GoogleCalendarConnection::factory()->create(['user_id' => $this->user->id]);
    Http::fake([
        '*calendar/v3/calendars/*/events*' => Http::sequence()
            ->push(['items' => [['id' => 'cancelled', 'status' => 'cancelled', 'start' => ['dateTime' => '2026-07-14T09:00:00Z']]], 'nextPageToken' => 'more'])
            ->push(['items' => collect(range(1, 6))->map(fn (int $number) => ['id' => "event-$number", 'start' => ['dateTime' => "2026-07-1$number\T09:00:00Z"]])->all()]),
    ]);

    $this->actingAs($this->user)->getJson(route('google-calendar.upcoming', ['calendar_id' => 'team@example.com']))
        ->assertOk()->assertJsonCount(5, 'events')->assertJsonPath('events.0.id', 'event-1');
    Http::assertSentCount(2);
    Http::assertSent(fn ($request) => str_contains($request->url(), 'team%40example.com/events')
        && $request['timeMin'] === now()->toRfc3339String()
        && $request['orderBy'] === 'startTime' && $request['singleEvents'] === 'true'
        && ! isset($request['timeMax']));
});

test('upcoming events require a connected user and a calendar identifier', function () {
    $this->actingAs($this->user)->getJson(route('google-calendar.upcoming'))->assertUnprocessable()
        ->assertJsonValidationErrors('calendar_id');
    $this->getJson(route('google-calendar.upcoming', ['calendar_id' => 'primary']))->assertUnprocessable();
});

test('links documents and collection entries to an event for the current user', function () {
    $workspace = Workspace::factory()->create(['name' => 'Mein Workspace', 'slug' => 'mine']);
    $workspace->members()->attach($this->user, ['role' => 'viewer']);
    $collection = $workspace->collections()->create(['name' => 'Projekte']);
    $document = Article::factory()->for($workspace)->create(['title' => 'Projektseite']);
    $entry = Article::factory()->for($workspace)->create(['title' => 'Projekteintrag', 'collection_id' => $collection->id]);
    GoogleCalendarConnection::factory()->create(['user_id' => $this->user->id]);
    $this->actingAs($this->user);
    $event = ['calendar_id' => 'calendar@example.com', 'event_id' => 'event/one'];

    $this->getJson(route('google-calendar.article-search', ['q' => 'Projekt']))->assertOk()->assertJsonCount(2, 'articles')
        ->assertJsonFragment(['collection' => 'Projekte']);
    $this->getJson(route('google-calendar.article-search', ['q' => 'projekt']))->assertOk()->assertJsonCount(2, 'articles');
    foreach ([$document, $entry, $document] as $article) {
        $this->postJson(route('google-calendar.article-links.store'), [...$event, 'article_id' => $article->id])->assertOk();
    }
    $this->getJson(route('google-calendar.article-links.index', $event))->assertOk()->assertJsonCount(2, 'articles');
    $this->getJson(route('google-calendar.article-links.index', [...$event, 'event_id' => 'another']))->assertOk()->assertJsonCount(0, 'articles');
    $this->getJson(route('google-calendar.article-links.index', [...$event, 'calendar_id' => 'another']))->assertOk()->assertJsonCount(0, 'articles');
    $this->deleteJson(route('google-calendar.article-links.destroy'), [...$event, 'article_id' => $document->id])->assertOk();
    $this->getJson(route('google-calendar.article-links.index', $event))->assertOk()->assertJsonCount(1, 'articles')->assertJsonPath('articles.0.id', $entry->id);
});

test('event links and search respect user isolation and changed document access', function () {
    $owner = User::factory()->create();
    $other = User::factory()->create();
    $workspace = Workspace::factory()->create(['name' => 'Privat', 'slug' => 'private']);
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::factory()->for($workspace)->create(['title' => 'Geheimes Dokument']);
    $share = ArticleShare::query()->forceCreate([
        'article_id' => $article->id, 'invited_by' => $owner->id, 'recipient_user_id' => $this->user->id,
        'recipient_email' => $this->user->email, 'permission' => 'view', 'token_hash' => hash('sha256', 'test'), 'accepted_at' => now(),
    ]);
    GoogleCalendarConnection::factory()->create(['user_id' => $this->user->id]);
    GoogleCalendarConnection::factory()->create(['user_id' => $other->id]);
    $event = ['calendar_id' => 'shared-calendar', 'event_id' => 'event'];
    $this->actingAs($this->user)->getJson(route('google-calendar.article-search', ['q' => 'Geheim']))->assertOk()->assertJsonPath('articles.0.id', $article->id);
    $this->postJson(route('google-calendar.article-links.store'), [...$event, 'article_id' => $article->id])->assertOk();
    $this->actingAs($other)->getJson(route('google-calendar.article-links.index', $event))->assertOk()->assertJsonCount(0, 'articles');
    $this->postJson(route('google-calendar.article-links.store'), [...$event, 'article_id' => $article->id])->assertForbidden();
    $this->getJson(route('google-calendar.article-search', ['q' => 'Geheim']))->assertOk()->assertJsonCount(0, 'articles');
    $share->delete();
    $this->actingAs($this->user)->getJson(route('google-calendar.article-links.index', $event))->assertOk()->assertJsonCount(0, 'articles');
    $this->postJson(route('google-calendar.article-links.store'), [...$event, 'article_id' => $article->id])->assertForbidden();
});
