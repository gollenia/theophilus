<?php

use App\Mcp\Servers\TheophilusServer;
use App\Mcp\Support\ResourceAccessToken;
use App\Mcp\Tools\ListCollections;
use App\Mcp\Tools\ListDocuments;
use App\Mcp\Tools\ListWorkspaces;
use App\Mcp\Tools\ReadCollection;
use App\Mcp\Tools\ReadDocument;
use App\Mcp\Tools\SearchDocuments;
use App\Models\Article;
use App\Models\OAuthUser;
use App\Models\User;
use Laravel\Passport\Bridge\AccessToken;
use Laravel\Passport\Passport;
use Lcobucci\JWT\Encoding\JoseEncoder;
use Lcobucci\JWT\Token\Parser;

beforeEach(function () {
    static $privateKey;
    static $publicKey;
    if (! $privateKey) {
        $key = openssl_pkey_new(['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
        openssl_pkey_export($key, $privateKey);
        $publicKey = openssl_pkey_get_details($key)['key'];
    }
    config(['passport.private_key' => $privateKey, 'passport.public_key' => $publicKey]);
});

function mcpUser(): array
{
    $user = User::factory()->create();
    $workspace = $user->workspaces()->firstOrFail();
    $oauthUser = OAuthUser::query()->findOrFail($user->id);

    return [$user, $workspace, $oauthUser];
}

test('MCP rejects unauthenticated requests and requires an access scope', function () {
    $payload = ['jsonrpc' => '2.0', 'id' => 1, 'method' => 'tools/list'];
    $this->postJson('/mcp', $payload)->assertUnauthorized()->assertHeader('WWW-Authenticate');

    [, , $oauthUser] = mcpUser();
    Passport::actingAs($oauthUser, ['documents:read'], 'api');
    $this->postJson('/mcp', $payload)->assertForbidden();
});

test('workspace and document tools never return another users data', function () {
    [, $workspace, $oauthUser] = mcpUser();
    [, $foreignWorkspace] = mcpUser();
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Eigenes Dokument']);
    $article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Eigener Inhalt']]]]]);
    $foreign = Article::query()->forceCreate(['workspace_id' => $foreignWorkspace->id, 'title' => 'Fremdes Geheimnis']);
    $foreign->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Fremder Inhalt']]]]]);

    TheophilusServer::actingAs($oauthUser)->tool(ListWorkspaces::class)->assertOk()->assertSee($workspace->name)->assertDontSee($foreignWorkspace->name);
    TheophilusServer::actingAs($oauthUser)->tool(ListDocuments::class, ['workspace_id' => $workspace->id])->assertOk()->assertSee('Eigenes Dokument')->assertDontSee('Fremdes Geheimnis');
    TheophilusServer::actingAs($oauthUser)->tool(ListDocuments::class, ['workspace_id' => $foreignWorkspace->id])->assertHasErrors();
    TheophilusServer::actingAs($oauthUser)->tool(SearchDocuments::class, ['workspace_id' => $workspace->id, 'query' => 'Inhalt'])->assertOk()->assertSee('Eigenes Dokument')->assertDontSee('Fremdes Geheimnis');
    TheophilusServer::actingAs($oauthUser)->tool(SearchDocuments::class, ['workspace_id' => $foreignWorkspace->id, 'query' => 'Inhalt'])->assertHasErrors();
    TheophilusServer::actingAs($oauthUser)->tool(ReadDocument::class, ['document_id' => $article->id])->assertOk()->assertSee('Eigener Inhalt');
    TheophilusServer::actingAs($oauthUser)->tool(ReadDocument::class, ['document_id' => $foreign->id])->assertHasErrors()->assertDontSee('Fremder Inhalt');
});

test('MCP tools refuse deactivated users and invalid input', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    TheophilusServer::actingAs($oauthUser)->tool(SearchDocuments::class, ['workspace_id' => $workspace->id, 'query' => ''])->assertHasErrors();
    $user->forceFill(['is_active' => false])->save();
    TheophilusServer::actingAs($oauthUser)->tool(ListWorkspaces::class)->assertHasErrors();
});

test('long documents can be read in successive block pages', function () {
    [, $workspace, $oauthUser] = mcpUser();
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Langes Dokument']);
    $blocks = array_map(fn (int $number) => ['type' => 'p', 'children' => [['text' => "block-{$number}"]]], range(0, 50));
    $article->document()->create(['content' => $blocks]);

    TheophilusServer::actingAs($oauthUser)->tool(ReadDocument::class, ['document_id' => $article->id])
        ->assertOk()->assertSee('block-49')->assertDontSee('block-50')->assertSee('"next_offset":50');
    TheophilusServer::actingAs($oauthUser)->tool(ReadDocument::class, ['document_id' => $article->id, 'offset' => 50])
        ->assertOk()->assertSee('block-50')->assertSee('"next_offset":null');
});

test('collections expose their entries and stored properties only to workspace members', function () {
    [, $workspace, $oauthUser] = mcpUser();
    [, $foreignWorkspace] = mcpUser();
    $collection = $workspace->collections()->create(['name' => 'Predigten', 'description' => 'Meine Sammlung']);
    $foreign = $foreignWorkspace->collections()->create(['name' => 'Fremde Sammlung']);
    $archived = $workspace->collections()->create(['name' => 'Archiv', 'archived_at' => now()]);
    $property = $collection->properties()->create(['key' => 'status', 'name' => 'Status', 'type' => 'select']);
    $option = $property->options()->create(['value' => 'ready', 'label' => 'Fertig']);
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Mein Eintrag']);
    $value = $article->propertyValues()->forceCreate(['property_id' => $property->id]);
    $value->options()->attach($option);

    TheophilusServer::actingAs($oauthUser)->tool(ListCollections::class, ['workspace_id' => $workspace->id])
        ->assertOk()->assertSee('Predigten')->assertDontSee('Fremde Sammlung')->assertDontSee('Archiv');
    TheophilusServer::actingAs($oauthUser)->tool(ListCollections::class, ['workspace_id' => $foreignWorkspace->id])->assertHasErrors();
    TheophilusServer::actingAs($oauthUser)->tool(ReadCollection::class, ['collection_id' => $foreign->id])->assertHasErrors();
    TheophilusServer::actingAs($oauthUser)->tool(ReadCollection::class, ['collection_id' => $collection->id])
        ->assertOk()->assertSee('Predigten')->assertSee('Mein Eintrag')->assertSee('Status')->assertSee('Fertig');
    TheophilusServer::actingAs($oauthUser)->tool(ReadCollection::class, ['collection_id' => $archived->id])->assertOk()->assertSee('Archiv');
});

test('collection entries are paginated and omit deleted entries', function () {
    [, $workspace, $oauthUser] = mcpUser();
    $collection = $workspace->collections()->create(['name' => 'Sammlung']);
    foreach (range(0, 50) as $number) {
        Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => "Eintrag-{$number}"]);
    }
    $deleted = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Gelöscht']);
    $deleted->delete();

    TheophilusServer::actingAs($oauthUser)->tool(ReadCollection::class, ['collection_id' => $collection->id])
        ->assertOk()->assertSee('Eintrag-49')->assertDontSee('Eintrag-50')->assertDontSee('Gelöscht')->assertSee('"next_page":2');
    TheophilusServer::actingAs($oauthUser)->tool(ReadCollection::class, ['collection_id' => $collection->id, 'page' => 2])
        ->assertOk()->assertSee('Eintrag-50')->assertSee('"next_page":null');
});

test('OAuth discovery and client registration use the expected ChatGPT redirect', function () {
    $this->getJson('/.well-known/oauth-authorization-server')->assertOk()->assertJsonPath('code_challenge_methods_supported.0', 'S256');
    $this->getJson('/.well-known/oauth-protected-resource/mcp')->assertOk()->assertJsonPath('scopes_supported.0', 'mcp:use');
    $this->postJson('/oauth/register', ['client_name' => 'ChatGPT', 'redirect_uris' => ['https://chatgpt.com/connector/oauth/example']])->assertCreated()->assertJsonPath('scope', 'mcp:use');
    $this->postJson('/oauth/register', ['client_name' => 'Untrusted', 'redirect_uris' => ['https://example.com/callback']])->assertBadRequest();
});

test('OAuth rejects a resource other than the MCP endpoint', function () {
    $this->getJson('/oauth/authorize?resource=https://example.com/other')->assertBadRequest()->assertJsonPath('error', 'invalid_target');
    $this->postJson('/oauth/token', ['resource' => 'https://example.com/other'])->assertBadRequest()->assertJsonPath('error', 'invalid_target');
});

test('an accepted document share follows the existing view policy', function () {
    [$recipient, , $oauthUser] = mcpUser();
    [$owner, $foreignWorkspace] = mcpUser();
    $foreign = Article::query()->forceCreate(['workspace_id' => $foreignWorkspace->id, 'title' => 'Geteiltes Dokument']);
    $foreign->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Geteilter Inhalt']]]]]);
    $share = $foreign->shares()->forceCreate([
        'invited_by' => $owner->id, 'recipient_user_id' => $recipient->id, 'recipient_email' => $recipient->email,
        'token_hash' => hash('sha256', 'test-share'), 'permission' => 'view',
    ]);
    TheophilusServer::actingAs($oauthUser)->tool(ReadDocument::class, ['document_id' => $foreign->id])->assertHasErrors();
    $share->forceFill(['accepted_at' => now()])->save();
    TheophilusServer::actingAs($oauthUser)->tool(ReadDocument::class, ['document_id' => $foreign->id])->assertOk()->assertSee('Geteilter Inhalt');
});

test('a registered OAuth client can authorize and call the MCP server over HTTP', function () {
    [$user, $workspace] = mcpUser();
    $collection = $workspace->collections()->create(['name' => 'HTTP-Sammlung']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'HTTP-Dokument']);
    $article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Inhalt über MCP']]]]]);
    $callback = 'https://chatgpt.com/connector/oauth/example';
    $client = $this->postJson('/oauth/register', ['client_name' => 'ChatGPT', 'redirect_uris' => [$callback]])
        ->assertCreated()->json('client_id');
    $verifier = str_repeat('v', 64);
    $challenge = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');
    $this->actingAs($user)->get(route('passport.authorizations.authorize', [
        'client_id' => $client, 'redirect_uri' => $callback, 'response_type' => 'code',
        'scope' => 'mcp:use', 'state' => 'state-123', 'code_challenge' => $challenge, 'code_challenge_method' => 'S256',
        'resource' => url('/mcp'),
    ]))->assertOk();
    $response = $this->post(route('passport.authorizations.approve'), [
        'state' => 'state-123', 'client_id' => $client, 'auth_token' => session('authToken'),
    ])->assertRedirect();
    parse_str(parse_url($response->headers->get('Location'), PHP_URL_QUERY), $query);
    $tokens = $this->postJson(route('passport.token'), [
        'grant_type' => 'authorization_code', 'client_id' => $client, 'redirect_uri' => $callback,
        'code_verifier' => $verifier, 'code' => $query['code'], 'resource' => url('/mcp'),
    ])->assertOk()->json();
    $token = $tokens['access_token'];
    $claims = (new Parser(new JoseEncoder))->parse($token)->claims();
    expect($claims->get('iss'))->toBe(rtrim(config('app.url'), '/'));
    expect($claims->get('aud'))->toContain($client, url('/mcp'));
    $this->app['auth']->forgetGuards();

    $tools = $this->withToken($token)->postJson('/mcp', [
        'jsonrpc' => '2.0', 'id' => 3, 'method' => 'tools/list',
    ])->assertOk()->assertJsonCount(6, 'result.tools')->assertJsonPath('result.tools.0.annotations.readOnlyHint', true);
    $readTool = collect($tools->json('result.tools'))->firstWhere('name', 'read_document');
    $listTool = collect($tools->json('result.tools'))->firstWhere('name', 'list_documents');
    expect($readTool)->not->toHaveKey('outputSchema');
    expect($listTool)->not->toHaveKey('outputSchema');
    $this->withToken($token)->postJson('/mcp', [
        'jsonrpc' => '2.0', 'id' => 1, 'method' => 'tools/call',
        'params' => ['name' => 'list_workspaces', 'arguments' => (object) []],
    ])->assertOk()->assertSee($workspace->name, false);
    $readResponse = $this->withToken($token)->postJson('/mcp', [
        'jsonrpc' => '2.0', 'id' => 4, 'method' => 'tools/call',
        'params' => ['name' => 'read_document', 'arguments' => ['document_id' => $article->id]],
    ])->assertOk()->assertJsonPath('result.content.0.type', 'text');
    expect($readResponse->json('result'))->not->toHaveKey('structuredContent');
    expect(json_decode($readResponse->json('result.content.0.text'), true))
        ->toHaveKey('blocks.0.children.0.text', 'Inhalt über MCP')
        ->not->toHaveKey('content');
    $collectionResponse = $this->withToken($token)->postJson('/mcp', [
        'jsonrpc' => '2.0', 'id' => 5, 'method' => 'tools/call',
        'params' => ['name' => 'read_collection', 'arguments' => ['collection_id' => $collection->id]],
    ])->assertOk()->assertJsonPath('result.content.0.type', 'text');
    expect(json_decode($collectionResponse->json('result.content.0.text'), true))
        ->toHaveKey('collection.name', 'HTTP-Sammlung')
        ->not->toHaveKey('content');

    $renewed = $this->postJson(route('passport.token'), [
        'grant_type' => 'refresh_token', 'client_id' => $client,
        'refresh_token' => $tokens['refresh_token'], 'resource' => url('/mcp'),
    ])->assertOk()->json('access_token');
    $renewedClaims = (new Parser(new JoseEncoder))->parse($renewed)->claims();
    expect($renewedClaims->get('iss'))->toBe(rtrim(config('app.url'), '/'));
    expect($renewedClaims->get('aud'))->toContain($client, url('/mcp'));
    $this->app['auth']->forgetGuards();
    $this->withToken($renewed)->postJson('/mcp', [
        'jsonrpc' => '2.0', 'id' => 2, 'method' => 'tools/call',
        'params' => ['name' => 'list_workspaces', 'arguments' => (object) []],
    ])->assertOk()->assertSee($workspace->name, false);
});

test('a valid OAuth token without the MCP audience cannot access the MCP server', function () {
    [$user] = mcpUser();
    $callback = 'https://chatgpt.com/connector/oauth/legacy';
    $client = $this->postJson('/oauth/register', ['client_name' => 'ChatGPT', 'redirect_uris' => [$callback]])
        ->assertCreated()->json('client_id');
    $verifier = str_repeat('v', 64);
    $challenge = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');
    $this->actingAs($user)->get(route('passport.authorizations.authorize', [
        'client_id' => $client, 'redirect_uri' => $callback, 'response_type' => 'code',
        'scope' => 'mcp:use', 'state' => 'state-123', 'code_challenge' => $challenge, 'code_challenge_method' => 'S256',
    ]))->assertOk();
    $response = $this->post(route('passport.authorizations.approve'), [
        'state' => 'state-123', 'client_id' => $client, 'auth_token' => session('authToken'),
    ])->assertRedirect();
    parse_str(parse_url($response->headers->get('Location'), PHP_URL_QUERY), $query);

    Passport::useAccessTokenEntity(AccessToken::class);
    try {
        $token = $this->postJson(route('passport.token'), [
            'grant_type' => 'authorization_code', 'client_id' => $client, 'redirect_uri' => $callback,
            'code_verifier' => $verifier, 'code' => $query['code'],
        ])->assertOk()->json('access_token');
    } finally {
        Passport::useAccessTokenEntity(ResourceAccessToken::class);
    }
    $this->app['auth']->forgetGuards();
    $this->withToken($token)->postJson('/mcp', [
        'jsonrpc' => '2.0', 'id' => 1, 'method' => 'tools/list',
    ])->assertUnauthorized();
});
