<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\Request;

function navigationCollection(): array
{
    $user = User::factory()->create();
    $workspace = Workspace::query()->create(['name' => 'Navigation', 'slug' => 'navigation']);
    $workspace->members()->attach($user, ['role' => 'viewer']);
    $collection = $workspace->collections()->create(['name' => 'Sammlung']);
    $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'Tabelle', 'presentation_type' => 'table', 'query_definition' => ['sorts' => []]]);

    return [$user, $workspace, $collection];
}

test('collection navigation follows the table sorting with compact entry data', function () {
    [$user, $workspace, $collection] = navigationCollection();
    $first = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Zweiter']);
    $second = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Erster']);
    $collection->views()->firstOrFail()->update(['query_definition' => ['sorts' => [['property_id' => 0, 'direction' => 'asc']]]]);
    $url = route('collections.navigation.index', [$workspace, $collection]);

    $this->actingAs($user)->getJson($url)->assertOk()->assertJsonCount(2, 'entries')
        ->assertJsonPath('entries.0.id', $second->id)->assertJsonPath('entries.1.id', $first->id)
        ->assertJsonPath('entries.0.public_id', $second->public_id);
    $this->getJson($url)->assertOk()->assertJsonMissingPath('entries.0.document')->assertJsonMissingPath('entries.0.property_values');
});

test('collection navigation sorts ascending when a stored sort has no direction', function () {
    [$user, $workspace, $collection] = navigationCollection();
    $later = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Zweiter']);
    $earlier = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Erster']);
    $collection->views()->firstOrFail()->update(['query_definition' => ['sorts' => [['property_id' => 0]]]]);

    $this->actingAs($user)->getJson(route('collections.navigation.index', [$workspace, $collection]))
        ->assertOk()->assertJsonPath('entries.0.id', $earlier->id)->assertJsonPath('entries.1.id', $later->id);
});

test('collection entry links return an inertia partial response with the target document', function () {
    [$user, $workspace, $collection] = navigationCollection();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Ziel']);
    $article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Zielinhalt']]]]]);
    $version = app(HandleInertiaRequests::class)->version(Request::create('/'));

    $this->actingAs($user)->withHeaders([
        'X-Inertia' => 'true',
        'X-Inertia-Version' => $version ?? '',
        'X-Inertia-Partial-Component' => 'articles/show',
        'X-Inertia-Partial-Data' => 'article,childArticles,document,propertyInspector,canEditDocument,canEditCoverImage,workspace,workspaces',
    ])->get(route('public-articles.show', $article->public_id))
        ->assertOk()->assertHeader('X-Inertia', 'true')
        ->assertJsonPath('component', 'articles/show')->assertJsonPath('props.article.id', $article->id)
        ->assertJsonPath('props.document.content.0.children.0.text', 'Zielinhalt')
        ->assertJsonMissingPath('props.articles');
});

test('collection navigation returns all entries including those beyond fifty', function () {
    [$user, $workspace, $collection] = navigationCollection();
    $articles = collect(range(1, 55))->map(fn (int $number) => Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => sprintf('Eintrag %03d', $number)]));
    $url = route('collections.navigation.index', [$workspace, $collection]);

    $this->actingAs($user)->getJson($url)->assertOk()->assertJsonCount(55, 'entries')
        ->assertJsonPath('entries.52.id', $articles[52]->id)->assertJsonPath('entries.54.id', $articles[54]->id);
});

test('collection navigation uses the property ordering of the table view', function () {
    [$user, $workspace, $collection] = navigationCollection();
    $property = $collection->properties()->create(['name' => 'Nummer', 'key' => 'nummer', 'type' => 'number']);
    $first = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'A']);
    $second = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'B']);
    $first->propertyValues()->forceCreate(['property_id' => $property->id, 'value_number' => 1]);
    $second->propertyValues()->forceCreate(['property_id' => $property->id, 'value_number' => 2]);
    $collection->views()->firstOrFail()->update(['query_definition' => ['sorts' => [['property_id' => $property->id, 'direction' => 'desc']]]]);

    $this->actingAs($user)->getJson(route('collections.navigation.index', [$workspace, $collection]))
        ->assertOk()->assertJsonPath('entries.0.id', $second->id)->assertJsonPath('entries.1.id', $first->id);
    $this->getJson(route('collections.navigation.index', [$workspace, $collection]))
        ->assertOk()->assertJsonPath('entries.0.id', $second->id);
});

test('collection property sorting orders missing values consistently', function () {
    [$user, $workspace, $collection] = navigationCollection();
    $property = $collection->properties()->create(['name' => 'Nummer', 'key' => 'nummer', 'type' => 'number']);
    $withValue = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Mit Wert']);
    $withoutValue = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Ohne Wert']);
    $withValue->propertyValues()->forceCreate(['property_id' => $property->id, 'value_number' => 2]);
    $view = $collection->views()->firstOrFail();
    $url = route('collections.navigation.index', [$workspace, $collection]);
    $this->actingAs($user);

    $view->update(['query_definition' => ['sorts' => [['property_id' => $property->id, 'direction' => 'asc']]]]);
    $this->getJson($url)->assertOk()->assertJsonPath('entries.0.id', $withoutValue->id)->assertJsonPath('entries.1.id', $withValue->id);
    $view->update(['query_definition' => ['sorts' => [['property_id' => $property->id, 'direction' => 'desc']]]]);
    $this->getJson($url)->assertOk()->assertJsonPath('entries.0.id', $withValue->id)->assertJsonPath('entries.1.id', $withoutValue->id);
});

test('a document share does not expose the rest of its collection', function () {
    [$owner, $workspace, $collection] = navigationCollection();
    $recipient = User::factory()->create();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Freigabe']);
    $article->shares()->forceCreate(['invited_by' => $owner->id, 'recipient_user_id' => $recipient->id, 'recipient_email' => $recipient->email, 'token_hash' => hash('sha256', 'navigation-share'), 'permission' => 'view', 'accepted_at' => now()]);

    $this->actingAs($recipient)->get(route('articles.show', [$workspace, $article]))
        ->assertOk()->assertInertia(fn ($page) => $page->where('propertyInspector', null));
    $this->getJson(route('collections.navigation.index', [$workspace, $collection]))->assertForbidden();
});

test('collection navigation requires membership in the correct workspace', function () {
    [$user, $workspace, $collection] = navigationCollection();
    $outsider = User::factory()->create();
    $other = Workspace::query()->create(['name' => 'Andere', 'slug' => 'andere']);
    $other->members()->attach($user, ['role' => 'viewer']);

    $this->getJson(route('collections.navigation.index', [$workspace, $collection]))->assertUnauthorized();
    $this->actingAs($outsider)->getJson(route('collections.navigation.index', [$workspace, $collection]))->assertForbidden();
    $this->actingAs($user)->getJson(route('collections.navigation.index', [$other, $collection]))->assertNotFound();
});
