<?php

use App\Mcp\Servers\TheophilusServer;
use App\Mcp\Support\InteractiveSpecValidator;
use App\Mcp\Support\ResourceAccessToken;
use App\Mcp\Tools\CreateDocument;
use App\Mcp\Tools\CreateIdea;
use App\Mcp\Tools\CreateTask;
use App\Mcp\Tools\EditDocument;
use App\Mcp\Tools\GetInteractiveCatalog;
use App\Mcp\Tools\ListCollections;
use App\Mcp\Tools\ListDocuments;
use App\Mcp\Tools\ListIdeas;
use App\Mcp\Tools\ListTasks;
use App\Mcp\Tools\ListWorkspaces;
use App\Mcp\Tools\ReadCollection;
use App\Mcp\Tools\ReadDocument;
use App\Mcp\Tools\ReadIdea;
use App\Mcp\Tools\ReadTask;
use App\Mcp\Tools\SearchDocuments;
use App\Models\Article;
use App\Models\Comment;
use App\Models\Idea;
use App\Models\InboxItem;
use App\Models\MediaAsset;
use App\Models\OAuthUser;
use App\Models\Task;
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

test('reading a document returns annotations for the current page of blocks only', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Dokument']);
    $blocks = array_fill(0, 51, ['type' => 'p', 'children' => [['text' => 'Inhalt']]]);
    $blocks[0]['id'] = 'first-block';
    $blocks[0]['children'][] = ['id' => 'nested-block', 'type' => 'p', 'children' => [['text' => 'Verschachtelt']]];
    $blocks[50]['id'] = 'last-block';
    $article->document()->create(['content' => $blocks]);

    foreach ([
        ['first-block', 'Erste Anmerkung', 'yellow'],
        ['nested-block', 'Verschachtelte Anmerkung', 'blue'],
        ['last-block', 'Spätere Anmerkung', 'green'],
        ['first-block', 'Normaler Kommentar', null],
    ] as [$blockId, $body, $color]) {
        $comment = new Comment(['block_id' => $blockId, 'body' => $body, 'annotation_color' => $color]);
        $comment->workspace_id = $workspace->id;
        $comment->author_id = $user->id;
        $article->comments()->save($comment);
    }

    TheophilusServer::actingAs($oauthUser)->tool(ReadDocument::class, ['document_id' => $article->id])
        ->assertOk()->assertSee('Erste Anmerkung')->assertSee('Verschachtelte Anmerkung')
        ->assertSee('yellow')->assertDontSee('Spätere Anmerkung')->assertDontSee('Normaler Kommentar');
    TheophilusServer::actingAs($oauthUser)->tool(ReadDocument::class, ['document_id' => $article->id, 'offset' => 50])
        ->assertOk()->assertSee('Spätere Anmerkung')->assertDontSee('Erste Anmerkung');
});

test('reading a collection entry includes its properties and accessible relations', function () {
    [$owner, $workspace, $oauthUser] = mcpUser();
    [$recipient, $foreignWorkspace, $foreignOauth] = mcpUser();
    $collection = $workspace->collections()->create(['name' => 'Predigten']);
    $status = $collection->properties()->create(['key' => 'status', 'name' => 'Status', 'type' => 'select']);
    $option = $status->options()->create(['value' => 'ready', 'label' => 'Fertig']);
    $relation = $collection->properties()->create(['key' => 'link', 'name' => 'Verknüpft', 'type' => 'relation']);
    $collection->properties()->create(['key' => 'words', 'name' => 'Wörter', 'type' => 'word_count']);
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Eintrag']);
    $article->document()->create(['content' => [['id' => 'one', 'type' => 'p', 'children' => [['text' => 'Zwei Wörter']]]]]);
    $article->propertyValues()->forceCreate(['property_id' => $status->id])->options()->attach($option);
    $target = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Sichtbares Ziel']);
    $foreign = Article::factory()->create(['workspace_id' => $foreignWorkspace->id, 'title' => 'Fremdes Ziel']);
    $article->outgoingRelations()->forceCreate(['property_id' => $relation->id, 'target_article_id' => $target->id]);
    $article->outgoingRelations()->forceCreate(['property_id' => $relation->id, 'target_article_id' => $foreign->id]);

    TheophilusServer::actingAs($oauthUser)->tool(ReadDocument::class, ['document_id' => $article->id])
        ->assertOk()->assertSee('Predigten')->assertSee('Status')->assertSee('Fertig')->assertSee('Sichtbares Ziel')
        ->assertSee('"type":"word_count","value":2')->assertDontSee('Fremdes Ziel');

    $article->shares()->forceCreate(['invited_by' => $owner->id, 'recipient_user_id' => $recipient->id, 'recipient_email' => $recipient->email, 'token_hash' => hash('sha256', 'metadata-share'), 'permission' => 'view', 'accepted_at' => now()]);
    TheophilusServer::actingAs($foreignOauth)->tool(ReadDocument::class, ['document_id' => $article->id])
        ->assertOk()->assertSee('Zwei Wörter')->assertDontSee('Predigten')->assertDontSee('Fertig')->assertDontSee('Sichtbares Ziel');
});

test('MCP tools refuse deactivated users and invalid input', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    TheophilusServer::actingAs($oauthUser)->tool(SearchDocuments::class, ['workspace_id' => $workspace->id, 'query' => ''])->assertHasErrors();
    $user->forceFill(['is_active' => false])->save();
    TheophilusServer::actingAs($oauthUser)->tool(ListWorkspaces::class)->assertHasErrors();
});

test('MCP creates documents in permitted workspaces and under existing parents', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    [, $foreign] = mcpUser();
    $parent = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Elternseite']);
    $parentNode = $workspace->navigationNodes()->create(['navigable_type' => Article::class, 'navigable_id' => $parent->id, 'position' => 0]);

    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, ['workspace_id' => $workspace->id, 'title' => 'Neu', 'text' => "Erste Zeile\nZweite Zeile", 'parent_document_id' => $parent->id])->assertOk()->assertSee('Neu');
    expect($workspace->articles()->where('title', 'Neu')->exists())->toBeFalse();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_create')->sole();
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    $article = $workspace->articles()->where('title', 'Neu')->sole();
    expect($article->created_by)->toBe($user->id)
        ->and($article->navigationNode->parent_id)->toBe($parentNode->id)
        ->and($article->document->content[1]['children'][0]['text'])->toBe('Zweite Zeile');
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, ['workspace_id' => $foreign->id, 'title' => 'Nicht erlaubt'])->assertHasErrors();
    expect($foreign->articles()->count())->toBe(0);
});

test('approved MCP-created documents retain their origin after manual edits', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'MCP-Dokument', 'text' => 'Original',
    ])->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->sole();
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    $article = $workspace->articles()->where('title', 'MCP-Dokument')->sole();

    $this->patchJson(route('articles.update', [$workspace, $article]), [
        'content' => [['type' => 'p', 'children' => [['text' => 'Selbst bearbeitet']]]], 'content_version' => 1,
    ])->assertOk();
    $this->get(route('articles.show', [$workspace, $article]))->assertOk()->assertInertia(fn ($page) => $page
        ->where('article.mcp_created', true));
    expect($article->fresh()->mcp_created)->toBeTrue();
});

test('an MCP edit does not mark a manually created document as MCP-created', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Eigenes Dokument']);
    $article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Original']]]], 'content_version' => 1]);
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, [
        'document_id' => $article->id, 'content_version' => 1, 'operation' => 'append', 'text' => 'Ergänzung',
    ])->assertOk();
    $this->actingAs($user)->post(route('inbox.approve', InboxItem::query()->where('recipient_id', $user->id)->sole()))->assertRedirect();

    $this->get(route('articles.show', [$workspace, $article]))->assertOk()->assertInertia(fn ($page) => $page
        ->where('article.mcp_created', false));
});

test('approved MCP documents appear among the newest workspace pages', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $workspace->forceFill(['dashboard' => [['type' => 'newest']]])->save();
    $older = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Ältere Seite', 'created_at' => now()->subDay()]);

    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'MCP-Seite', 'text' => 'Inhalt',
    ])->assertOk();
    $this->actingAs($user)->get(route('workspaces.show', $workspace))->assertOk()->assertInertia(fn ($page) => $page
        ->has('newestArticles', 1)->where('newestArticles.0.id', $older->id));

    $proposal = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_create')->sole();
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    $article = $workspace->articles()->where('title', 'MCP-Seite')->sole();
    $this->get(route('workspaces.show', $workspace))->assertOk()->assertInertia(fn ($page) => $page
        ->has('newestArticles', 2)->where('newestArticles.0.id', $article->id)->where('newestArticles.1.id', $older->id));
});

test('MCP edits use document versions and preserve formatting and non-text blocks', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Dokument']);
    $article->document()->create(['content' => [
        ['type' => 'p', 'children' => [['text' => 'Hallo Welt', 'bold' => true]]],
        ['type' => 'img', 'asset_id' => 123, 'children' => [['text' => '']]],
    ]]);
    $version = $article->document->content_version;

    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, ['document_id' => $article->id, 'content_version' => $version, 'operation' => 'replace', 'find' => 'Welt', 'text' => 'Berge'])->assertOk();
    expect($article->document()->first()->content[0]['children'][0]['text'])->toBe('Hallo Welt');
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_edit')->sole();
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    expect($article->document()->first()->content[0]['children'][0])->toBe(['text' => 'Hallo Berge', 'bold' => true])
        ->and($article->document()->first()->content[1]['asset_id'])->toBe(123);
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, ['document_id' => $article->id, 'content_version' => $version, 'operation' => 'append', 'text' => 'Darf nicht gespeichert werden'])->assertHasErrors();
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, ['document_id' => $article->id, 'content_version' => $version + 1, 'operation' => 'append', 'text' => 'Neuer Absatz'])->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_edit')->sole();
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    expect($article->document()->first()->content[2]['children'][0]['text'])->toBe('Neuer Absatz');
});

test('MCP proposes native blocks together and supports appending and replacing the document', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $spec = ['root' => 'text', 'state' => [], 'elements' => ['text' => ['type' => 'Text', 'props' => ['text' => 'Interaktiv']]]];
    $blocks = [
        ['id' => 'heading', 'type' => 'h1', 'children' => [['text' => 'Überschrift', 'bold' => true]]],
        ['type' => 'code_block', 'lang' => 'php', 'children' => [['type' => 'code_line', 'children' => [['text' => 'echo 1;']]]]],
        ['type' => 'mermaid', 'source' => 'graph LR; A-->B', 'children' => [['text' => '']]],
        ['type' => 'interactive', 'spec' => $spec, 'children' => [['text' => '']]],
    ];
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Nativ', 'blocks' => $blocks,
    ])->assertOk();
    expect($workspace->articles()->where('title', 'Nativ')->exists())->toBeFalse();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->sole();
    expect($proposal->payload['content'][0])->toBe($blocks[0])
        ->and($proposal->payload['content'][1]['id'])->not->toBeEmpty()
        ->and($proposal->payload['content'][3]['schemaVersion'])->toBe(1);
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    $article = $workspace->articles()->where('title', 'Nativ')->sole();

    $append = ['document_id' => $article->id, 'content_version' => 1, 'operation' => 'append', 'blocks' => [['type' => 'p', 'children' => [['text' => 'Ergänzung']]]]];
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, $append)->assertOk();
    $this->actingAs($user)->post(route('inbox.approve', InboxItem::query()->where('recipient_id', $user->id)->sole()))->assertRedirect();
    expect($article->document()->first()->content[4]['children'][0]['text'])->toBe('Ergänzung');
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, $append)->assertHasErrors();

    $replacement = ['id' => 'heading', 'type' => 'h2', 'children' => [['text' => 'Neu']]];
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, [
        'document_id' => $article->id, 'content_version' => 2, 'operation' => 'replace_blocks', 'blocks' => [$replacement],
    ])->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->sole();
    expect($proposal->payload['before'])->toHaveCount(5);
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    expect($article->document()->first()->content)->toBe([$replacement]);

    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, [
        'document_id' => $article->id, 'content_version' => 3, 'operation' => 'replace_blocks', 'blocks' => [],
    ])->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->sole();
    $article->document()->update(['content_version' => 4]);
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertSessionHasErrors('proposal');
    expect($article->document()->first()->content)->toBe([$replacement]);
    $proposal->delete();
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, [
        'document_id' => $article->id, 'content_version' => 4, 'operation' => 'replace_blocks', 'blocks' => [],
    ])->assertOk();
    $this->actingAs($user)->post(route('inbox.approve', InboxItem::query()->where('recipient_id', $user->id)->sole()))->assertRedirect();
    expect($article->document()->first()->content)->toBe([]);
});

test('MCP rejects malformed, unsafe and conflicting native blocks', function () {
    [, $workspace, $oauthUser] = mcpUser();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Vorhanden']);
    $article->document()->create(['content' => [['id' => 'existing', 'type' => 'p', 'children' => [['text' => 'Text']]]]]);
    $base = ['workspace_id' => $workspace->id, 'title' => 'Ungültig'];
    foreach ([
        ['blocks' => [['type' => 'p']]],
        ['blocks' => [['type' => 'p', 'children' => [['type' => 'a', 'url' => 'javascript:alert(1)', 'children' => [['text' => 'Link']]]]]]],
        ['blocks' => [['type' => 'p', 'children' => [['type' => 'a', 'url' => "java\nscript:alert(1)", 'children' => [['text' => 'Link']]]]]]],
        ['blocks' => [['type' => 'interactive', 'spec' => ['root' => 'missing'], 'children' => [['text' => '']]]]],
        ['blocks' => [['type' => 'img', 'asset_id' => 999999, 'children' => [['text' => '']]]]],
        ['text' => 'Text', 'blocks' => []],
    ] as $invalid) {
        TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [...$base, ...$invalid])->assertHasErrors();
    }
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, [
        'document_id' => $article->id, 'content_version' => 1, 'operation' => 'append',
        'blocks' => [['id' => 'existing', 'type' => 'p', 'children' => [['text' => 'Doppelt']]]],
    ])->assertHasErrors();
    expect(InboxItem::query()->count())->toBe(0);
});

test('MCP rechecks native block media when a proposal is approved', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $asset = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => null]);
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Bild',
        'blocks' => [['type' => 'img', 'asset_id' => $asset->id, 'children' => [['text' => '']]]],
    ])->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->sole();
    $asset->delete();
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertSessionHasErrors('proposal');
    expect($workspace->articles()->where('title', 'Bild')->exists())->toBeFalse()
        ->and(InboxItem::query()->whereKey($proposal->id)->exists())->toBeTrue();
});

test('MCP converts markdown to editable document blocks when creating and appending', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $markdown = "# Gipfel\n\nEin **hoher** Berg mit [Link](https://example.com).\n\n- Erster\n  - Innen\n\n```php\necho 1;\n```\n\n| Höhe | Ort |\n| --- | --- |\n| 3770 | Tirol |";

    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Markdown', 'format' => 'markdown', 'text' => $markdown,
    ])->assertOk();
    $this->actingAs($user)->post(route('inbox.approve', InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_create')->sole()))->assertRedirect();
    $article = $workspace->articles()->where('title', 'Markdown')->sole();
    $blocks = $article->document->content;
    expect($blocks[0]['type'])->toBe('h1')
        ->and($blocks[1]['children'][1])->toMatchArray(['text' => 'hoher', 'bold' => true])
        ->and($blocks[1]['children'][3]['type'])->toBe('a')
        ->and($blocks[2]['listStyleType'])->toBe('disc')
        ->and($blocks[3]['indent'])->toBe(2)
        ->and($blocks[4]['type'])->toBe('code_block')
        ->and($blocks[4]['lang'])->toBe('php')
        ->and($blocks[4]['children'][0]['children'][0]['text'])->toBe('echo 1;')
        ->and($blocks[5]['type'])->toBe('table')
        ->and($blocks[5]['children'][0]['children'][0]['type'])->toBe('th');

    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, [
        'document_id' => $article->id, 'content_version' => 1, 'operation' => 'append', 'format' => 'markdown', 'text' => "## Ergänzung\n\nWeiterer Text",
    ])->assertOk();
    $this->actingAs($user)->post(route('inbox.approve', InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_edit')->sole()))->assertRedirect();
    expect($article->document()->first()->content[6]['type'])->toBe('h2');
});

test('MCP turns Mermaid markdown into editable diagram blocks when creating and appending', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $diagram = "flowchart LR\n    A[Start] --> B[Ziel]";

    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Diagramm', 'format' => 'markdown',
        'text' => "```mermaid\n{$diagram}\n```",
    ])->assertOk();

    $proposal = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_create')->sole();
    expect($proposal->payload['content'][0])->toMatchArray([
        'type' => 'mermaid', 'source' => $diagram, 'children' => [['text' => '']],
    ]);
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    $article = $workspace->articles()->where('title', 'Diagramm')->sole();

    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, [
        'document_id' => $article->id, 'content_version' => 1, 'operation' => 'append', 'format' => 'markdown',
        'text' => "```Mermaid\n{$diagram}\n```\n\n```php\necho 1;\n```",
    ])->assertOk();

    $proposal = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_edit')->sole();
    expect($proposal->payload['content'][1])->toMatchArray([
        'type' => 'mermaid', 'source' => $diagram, 'children' => [['text' => '']],
    ])->and($proposal->payload['content'][2])->toMatchArray(['type' => 'code_block', 'lang' => 'php']);
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    expect($article->document()->first()->content[1]['source'])->toBe($diagram);
});

test('MCP detects complete fences and math in omitted-format text', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $text = "# Formeln\n\nEnergie ist \$E=mc^2\$.\n\n\$\$\n\\frac{a}{b}\n\$\$\n\n```mermaid\ngraph LR; A-->B\n```\n\n```php\necho 1;\n```";
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Mathematik', 'text' => $text,
    ])->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->sole();
    $blocks = $proposal->payload['content'];
    expect($blocks[0]['type'])->toBe('h1')
        ->and($blocks[1]['children'][1])->toMatchArray(['type' => 'inline_equation', 'texExpression' => 'E=mc^2'])
        ->and($blocks[2])->toMatchArray(['type' => 'equation', 'texExpression' => '\\frac{a}{b}'])
        ->and($blocks[3]['type'])->toBe('mermaid')
        ->and($blocks[4])->toMatchArray(['type' => 'code_block', 'lang' => 'php']);
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    $article = $workspace->articles()->where('title', 'Mathematik')->sole();
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, [
        'document_id' => $article->id, 'content_version' => 1, 'operation' => 'append', 'text' => '$$x^2$$',
    ])->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->sole();
    expect($proposal->payload['content'][5])->toMatchArray(['type' => 'equation', 'texExpression' => 'x^2']);
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    expect($article->document()->first()->content[5]['texExpression'])->toBe('x^2');
});

test('MCP preserves explicit plain text and does not interpret code as math', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Literal', 'format' => 'plain', 'text' => "```mermaid\ngraph LR\n```",
    ])->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->sole();
    expect($proposal->payload['content'][0]['children'][0]['text'])->toBe('```mermaid');
    $proposal->delete();

    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Code', 'format' => 'markdown',
        'text' => "`\$x\$` und \\$5 und \\$10\n\n```text\n\$\$x\$\$\n```",
    ])->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->sole();
    expect($proposal->payload['content'][0]['children'][0])->toMatchArray(['text' => '$x$', 'code' => true])
        ->and($proposal->payload['content'][1]['type'])->toBe('code_block')
        ->and($proposal->payload['content'][1]['children'][0]['children'][0]['text'])->toBe('$$x$$');
});

test('MCP detects a closed fence without a format and warns about Markdown in native paragraph blocks', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $diagram = "```mermaid\ngraph LR; A-->B\n```";
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Erkannt', 'text' => $diagram,
    ])->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->sole();
    expect($proposal->payload['content'][0])->toMatchArray(['type' => 'mermaid', 'source' => 'graph LR; A-->B']);
    $proposal->delete();

    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Block',
        'blocks' => [['type' => 'p', 'children' => [['text' => $diagram, 'bold' => true]]]],
    ])->assertOk()->assertSee('Structured blocks are preserved literally');
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->sole();
    expect($proposal->payload['content'][0]['children'][0])->toBe(['text' => $diagram, 'bold' => true]);
    $proposal->delete();

    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Offen', 'text' => "```mermaid\ngraph LR; A-->B",
    ])->assertOk();
    expect(InboxItem::query()->where('recipient_id', $user->id)->sole()->payload['content'][0]['children'][0]['text'])->toBe('```mermaid');
});

test('MCP keeps a standalone inline formula in a valid paragraph', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Inline', 'text' => '$x_{1}$',
    ])->assertOk();
    $children = InboxItem::query()->where('recipient_id', $user->id)->sole()->payload['content'][0]['children'];
    expect($children)->toHaveCount(3)
        ->and($children[0])->toBe(['text' => ''])
        ->and($children[1])->toMatchArray(['type' => 'inline_equation', 'texExpression' => 'x_{1}'])
        ->and($children[2])->toBe(['text' => '']);
});

test('MCP rejects unsupported or unsafe markdown without changing documents', function () {
    [, $workspace, $oauthUser] = mcpUser();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Vorhanden']);
    $article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Original']]]]]);

    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Unsicher', 'format' => 'markdown', 'text' => '<script>alert(1)</script>',
    ])->assertHasErrors();
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, [
        'document_id' => $article->id, 'content_version' => 1, 'operation' => 'append', 'format' => 'markdown', 'text' => '![Bild](https://example.com/image.png)',
    ])->assertHasErrors();
    expect($workspace->articles()->where('title', 'Unsicher')->exists())->toBeFalse()
        ->and($article->document()->first()->content[0]['children'][0]['text'])->toBe('Original');
});

test('markdown preserves ordered list starts and task states', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Listen', 'format' => 'markdown', 'text' => "3. Drei\n4. Vier\n\n- [x] Fertig\n- [ ] Offen",
    ])->assertOk();
    $this->actingAs($user)->post(route('inbox.approve', InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_create')->sole()))->assertRedirect();
    $blocks = $workspace->articles()->where('title', 'Listen')->sole()->document->content;
    expect($blocks[0]['listStyleType'])->toBe('decimal')->and($blocks[0]['listStart'])->toBe(3)
        ->and($blocks[1]['listStart'])->toBe(4)
        ->and($blocks[2]['listStyleType'])->toBe('todo')->and($blocks[2]['checked'])->toBeTrue()
        ->and($blocks[3]['checked'])->toBeFalse();
});

test('MCP refuses ambiguous replacements and viewer writes', function () {
    [$owner, $workspace] = mcpUser();
    [$viewer, , $oauthViewer] = mcpUser();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $ownerOauth = OAuthUser::query()->findOrFail($owner->id);
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Dokument']);
    $article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'gleich gleich']]]]]);

    TheophilusServer::actingAs($oauthViewer)->tool(CreateDocument::class, ['workspace_id' => $workspace->id, 'title' => 'Nein'])->assertHasErrors();
    TheophilusServer::actingAs($oauthViewer)->tool(EditDocument::class, ['document_id' => $article->id, 'content_version' => 1, 'operation' => 'append', 'text' => 'Nein'])->assertHasErrors();
    TheophilusServer::actingAs($ownerOauth)->tool(EditDocument::class, ['document_id' => $article->id, 'content_version' => 1, 'operation' => 'replace', 'find' => 'gleich', 'text' => 'anders'])->assertHasErrors();
    expect($article->document()->first()->content[0]['children'][0]['text'])->toBe('gleich gleich');
});

test('workspace MCP permissions immediately restrict reading and writing including shared documents', function () {
    [$owner, $workspace, $oauthOwner] = mcpUser();
    [$recipient, , $oauthRecipient] = mcpUser();
    $collection = $workspace->collections()->create(['name' => 'Verborgene Sammlung']);
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Verborgener Artikel']);
    $article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Geheimer Inhalt']]]]]);
    $article->shares()->forceCreate(['invited_by' => $owner->id, 'recipient_user_id' => $recipient->id, 'recipient_email' => $recipient->email, 'token_hash' => hash('sha256', 'mcp-write-share'), 'permission' => 'edit', 'accepted_at' => now()]);

    $workspace->forceFill(['mcp_write_enabled' => false])->save();
    TheophilusServer::actingAs($oauthOwner)->tool(ReadDocument::class, ['document_id' => $article->id])->assertOk()->assertSee('Geheimer Inhalt');
    TheophilusServer::actingAs($oauthOwner)->tool(CreateDocument::class, ['workspace_id' => $workspace->id, 'title' => 'Nicht erlaubt'])->assertHasErrors();
    TheophilusServer::actingAs($oauthRecipient)->tool(EditDocument::class, ['document_id' => $article->id, 'content_version' => 1, 'operation' => 'append', 'text' => 'Nicht erlaubt'])->assertHasErrors();

    $workspace->forceFill(['mcp_read_enabled' => false, 'mcp_write_enabled' => true])->save();
    TheophilusServer::actingAs($oauthOwner)->tool(ListWorkspaces::class)->assertOk()->assertDontSee($workspace->name);
    TheophilusServer::actingAs($oauthOwner)->tool(ListDocuments::class, ['workspace_id' => $workspace->id])->assertHasErrors();
    TheophilusServer::actingAs($oauthOwner)->tool(SearchDocuments::class, ['workspace_id' => $workspace->id, 'query' => 'Geheimer'])->assertHasErrors();
    TheophilusServer::actingAs($oauthOwner)->tool(ListCollections::class, ['workspace_id' => $workspace->id])->assertHasErrors();
    TheophilusServer::actingAs($oauthOwner)->tool(ReadCollection::class, ['collection_id' => $collection->id])->assertHasErrors();
    TheophilusServer::actingAs($oauthRecipient)->tool(ReadDocument::class, ['document_id' => $article->id])->assertHasErrors();
    TheophilusServer::actingAs($oauthRecipient)->tool(EditDocument::class, ['document_id' => $article->id, 'content_version' => 1, 'operation' => 'append', 'text' => 'Nein'])->assertHasErrors();
    expect($article->document()->first()->content[0]['children'][0]['text'])->toBe('Geheimer Inhalt');
});

test('MCP edits shared documents only after an edit share is accepted', function () {
    [$owner, $workspace] = mcpUser();
    [$recipient, , $oauthRecipient] = mcpUser();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Freigabe']);
    $article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Original']]]]]);
    $share = $article->shares()->forceCreate(['invited_by' => $owner->id, 'recipient_user_id' => $recipient->id, 'recipient_email' => $recipient->email, 'token_hash' => hash('sha256', 'mcp-accepted-share'), 'permission' => 'edit']);
    $args = ['document_id' => $article->id, 'content_version' => 1, 'operation' => 'append', 'text' => 'Zusatz'];

    TheophilusServer::actingAs($oauthRecipient)->tool(EditDocument::class, $args)->assertHasErrors();
    $share->forceFill(['accepted_at' => now(), 'permission' => 'view'])->save();
    TheophilusServer::actingAs($oauthRecipient)->tool(EditDocument::class, $args)->assertHasErrors();
    $share->forceFill(['permission' => 'edit'])->save();
    TheophilusServer::actingAs($oauthRecipient)->tool(EditDocument::class, $args)->assertOk();
    $this->actingAs($recipient)->post(route('inbox.approve', InboxItem::query()->where('recipient_id', $recipient->id)->where('type', 'mcp_edit')->sole()))->assertRedirect();
    expect($article->document()->first()->content[1]['children'][0]['text'])->toBe('Zusatz');
});

test('only workspace owners can change MCP restrictions', function () {
    [$owner, $workspace] = mcpUser();
    [$editor] = mcpUser();
    $workspace->members()->attach($editor, ['role' => 'editor']);
    $url = route('settings.mcp.update', $workspace);

    $this->actingAs($editor)->put($url, ['mcp_read_enabled' => false, 'mcp_write_enabled' => false])->assertForbidden();
    $this->actingAs($owner)->put($url, ['mcp_read_enabled' => true, 'mcp_write_enabled' => false])->assertRedirect();
    expect($workspace->fresh()->mcp_read_enabled)->toBeTrue()->and($workspace->fresh()->mcp_write_enabled)->toBeFalse();
    $this->get(route('settings.mcp.index'))->assertInertia(fn ($page) => $page->component('profile/mcp')
        ->where('workspaces.0.mcp_read_enabled', true)->where('workspaces.0.mcp_write_enabled', false)->where('workspaces.0.role', 'owner'));
    $this->putJson($url, ['mcp_read_enabled' => 'invalid', 'mcp_write_enabled' => true])->assertUnprocessable();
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
    ])->assertOk()->assertJsonCount(15, 'result.tools')->assertJsonPath('result.tools.0.annotations.readOnlyHint', true);
    $readTool = collect($tools->json('result.tools'))->firstWhere('name', 'read_document');
    $listTool = collect($tools->json('result.tools'))->firstWhere('name', 'list_documents');
    $writeTool = collect($tools->json('result.tools'))->firstWhere('name', 'edit_document');
    expect($readTool)->not->toHaveKey('outputSchema');
    expect($listTool)->not->toHaveKey('outputSchema');
    expect($writeTool['annotations']['readOnlyHint'])->toBeFalse()->and($writeTool['annotations']['destructiveHint'])->toBeTrue();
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
    $writeResponse = $this->withToken($token)->postJson('/mcp', [
        'jsonrpc' => '2.0', 'id' => 6, 'method' => 'tools/call',
        'params' => ['name' => 'create_document', 'arguments' => ['workspace_id' => $workspace->id, 'title' => 'HTTP-Neu', 'text' => '  Original  ']],
    ])->assertOk()->assertJsonPath('result.content.0.type', 'text');
    $created = json_decode($writeResponse->json('result.content.0.text'), true);
    expect($created['status'])->toBe('pending_approval');
    $this->withoutHeader('Authorization')->actingAs($user)->post(route('inbox.approve', $created['proposal_id']))->assertRedirect();
    $this->app['auth']->forgetGuards();
    $createdArticle = $workspace->articles()->where('title', 'HTTP-Neu')->sole();
    $created['id'] = $createdArticle->id;
    $created['content_version'] = 1;
    expect($createdArticle->document->content[0]['children'][0]['text'])->toBe('  Original  ');
    $this->withToken($token)->postJson('/mcp', [
        'jsonrpc' => '2.0', 'id' => 7, 'method' => 'tools/call',
        'params' => ['name' => 'edit_document', 'arguments' => ['document_id' => $created['id'], 'content_version' => $created['content_version'], 'operation' => 'replace', 'find' => 'Original', 'text' => '']],
    ])->assertOk()->assertJsonPath('result.content.0.type', 'text')->assertJsonPath('result.isError', false);
    $this->withoutHeader('Authorization')->actingAs($user)->post(route('inbox.approve', InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_edit')->sole()))->assertRedirect();
    $this->app['auth']->forgetGuards();
    expect($createdArticle->document()->first()->content[0]['children'][0]['text'])->toBe('    ');
    $markdownResponse = $this->withToken($token)->postJson('/mcp', [
        'jsonrpc' => '2.0', 'id' => 10, 'method' => 'tools/call',
        'params' => ['name' => 'create_document', 'arguments' => ['workspace_id' => $workspace->id, 'title' => 'Markdown HTTP', 'format' => 'markdown', 'text' => "# Überschrift\n\n```php\necho 1;\n```"]],
    ])->assertOk()->assertJsonPath('result.isError', false);
    $markdownDocument = json_decode($markdownResponse->json('result.content.0.text'), true);
    $this->withoutHeader('Authorization')->actingAs($user)->post(route('inbox.approve', $markdownDocument['proposal_id']))->assertRedirect();
    $this->app['auth']->forgetGuards();
    $markdownBlocks = $workspace->articles()->where('title', 'Markdown HTTP')->sole()->document->content;
    expect($markdownBlocks[0]['type'])->toBe('h1')->and($markdownBlocks[1]['type'])->toBe('code_block');
    $workspace->forceFill(['mcp_write_enabled' => false])->save();
    $this->withToken($token)->postJson('/mcp', [
        'jsonrpc' => '2.0', 'id' => 8, 'method' => 'tools/call',
        'params' => ['name' => 'create_document', 'arguments' => ['workspace_id' => $workspace->id, 'title' => 'Gesperrt']],
    ])->assertOk()->assertJsonPath('result.isError', true);
    expect($workspace->articles()->where('title', 'Gesperrt')->exists())->toBeFalse();
    $workspace->forceFill(['mcp_read_enabled' => false])->save();
    $this->withToken($token)->postJson('/mcp', [
        'jsonrpc' => '2.0', 'id' => 9, 'method' => 'tools/call',
        'params' => ['name' => 'read_document', 'arguments' => ['document_id' => $created['id']]],
    ])->assertOk()->assertJsonPath('result.isError', true);
    $workspace->forceFill(['mcp_read_enabled' => true])->save();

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

test('MCP catalog and interactive proposals use the supported json render spec', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $spec = [
        'root' => 'main', 'state' => ['amount' => 5],
        'elements' => [
            'main' => ['type' => 'Stack', 'props' => (object) [], 'children' => ['slider', 'result']],
            'slider' => ['type' => 'Slider', 'props' => ['label' => 'Wert', 'min' => 0, 'max' => 10, 'step' => 1, 'value' => ['$bindState' => '/amount']]],
            'result' => ['type' => 'Result', 'props' => ['label' => 'Doppelt', 'value' => ['$computed' => 'multiply', 'args' => ['value' => ['$state' => '/amount'], 'factor' => 2]]]],
        ],
    ];
    TheophilusServer::actingAs($oauthUser)->tool(GetInteractiveCatalog::class)->assertOk()->assertSee('Slider')->assertSee('multiply');
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, ['workspace_id' => $workspace->id, 'title' => 'Rechner', 'format' => 'interactive', 'text' => json_encode($spec)])->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_create')->sole();
    expect($proposal->payload['content'][0]['type'])->toBe('interactive')->and($proposal->payload['content'][0]['schemaVersion'])->toBe(1);
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    $article = $workspace->articles()->where('title', 'Rechner')->sole();
    expect($article->document->content[0]['spec']['elements']['result']['props']['value']['$computed'])->toBe('multiply');
    $text = "# Beispiel\n\n```interactive\n".json_encode($spec)."\n```\n";
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, ['document_id' => $article->id, 'content_version' => $article->document->content_version, 'operation' => 'append', 'format' => 'markdown', 'text' => $text])->assertOk();
    $edit = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_edit')->sole();
    expect($edit->payload['content'][2]['type'])->toBe('interactive');
    $this->actingAs($user)->post(route('inbox.approve', $edit))->assertRedirect();
    expect($article->document->fresh()->content[2]['type'])->toBe('interactive');
});

test('MCP accepts flow diagrams and rejects unsupported styling', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $spec = [
        'root' => 'flow', 'state' => (object) [],
        'elements' => [
            'flow' => ['type' => 'Stack', 'props' => (object) [], 'children' => ['input', 'arrow', 'indexes']],
            'input' => ['type' => 'FlowStep', 'props' => ['title' => 'Alle Artikel', 'tone' => 'outline']],
            'arrow' => ['type' => 'FlowArrow', 'props' => ['direction' => 'down']],
            'indexes' => ['type' => 'Columns', 'props' => ['columns' => 2], 'children' => ['fulltext', 'vector']],
            'fulltext' => ['type' => 'FlowStep', 'props' => ['title' => 'Volltextindex', 'description' => 'Stichwortsuche', 'tone' => 'neutral', 'align' => 'left']],
            'vector' => ['type' => 'FlowStep', 'props' => ['title' => 'Vektorindex', 'tone' => 'sky']],
        ],
    ];
    TheophilusServer::actingAs($oauthUser)->tool(GetInteractiveCatalog::class)->assertOk()->assertSee('FlowStep')->assertSee('FlowArrow');
    $request = ['workspace_id' => $workspace->id, 'title' => 'Ablauf', 'format' => 'interactive'];
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [...$request, 'text' => json_encode($spec)])->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_create')->sole();
    expect($proposal->payload['content'][0]['spec']['elements']['fulltext']['props']['title'])->toBe('Volltextindex');

    $spec['elements']['vector']['props']['tone'] = 'url(https://example.com)';
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [...$request, 'text' => json_encode($spec)])->assertHasErrors();
    expect(InboxItem::query()->where('recipient_id', $user->id)->count())->toBe(1);
});

test('MCP rejects unsafe or inconsistent interactive specs without creating a proposal', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $spec = ['root' => 'slider', 'state' => ['value' => 1], 'elements' => ['slider' => ['type' => 'Slider', 'props' => ['label' => 'Wert', 'min' => 0, 'max' => 10, 'step' => 1, 'value' => ['$bindState' => '/value']]]]];
    $badBinding = $spec;
    $badBinding['state']['value'] = 'wrong';
    $badCode = $spec;
    $badCode['elements']['slider']['props']['onClick'] = 'alert(1)';
    $badGraph = $spec;
    $badGraph['root'] = 'missing';
    $badName = $spec;
    $badName['state'] = ['constructor' => 1];
    foreach ([$badBinding, $badCode, $badGraph, $badName] as $invalid) {
        TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, ['workspace_id' => $workspace->id, 'title' => 'Ungültig', 'format' => 'interactive', 'text' => json_encode($invalid)])->assertHasErrors();
    }
    expect(InboxItem::query()->where('recipient_id', $user->id)->count())->toBe(0);
});

test('interactive spec validation supports chained calculations, graphs and declarative svg', function () {
    $validator = app(InteractiveSpecValidator::class);
    $expression = ['$computed' => 'pow', 'args' => ['value' => ['$state' => '/x'], 'factor' => 2]];
    $spec = ['root' => 'main', 'state' => ['size' => 20, 'color' => 'blue'], 'elements' => [
        'main' => ['type' => 'Stack', 'props' => (object) [], 'children' => ['graph', 'drawing']],
        'graph' => ['type' => 'FunctionGraph', 'props' => ['label' => 'Quadrat', 'min' => -5, 'max' => 5, 'expression' => json_encode($expression)]],
        'drawing' => ['type' => 'Svg', 'props' => ['label' => 'Form', 'width' => 100, 'height' => 100, 'shapes' => [['id' => 'one', 'type' => 'circle', 'cx' => 50, 'cy' => 50, 'r' => ['$state' => '/size'], 'fill' => ['$state' => '/color']]]]],
    ]];
    expect($validator->block(json_encode($spec))['type'])->toBe('interactive');
    $spec['elements']['drawing']['props']['shapes'][0]['fill'] = 'url(https://example.com)';
    expect(fn () => $validator->block(json_encode($spec)))->toThrow(InvalidArgumentException::class);
    $spec['elements']['drawing']['props']['shapes'][0]['fill'] = 'blue';
    $spec['elements']['graph']['props']['expression'] = json_encode(['$computed' => 'pow', 'args' => ['value' => ['$state' => '/missing'], 'factor' => 2]]);
    expect(fn () => $validator->block(json_encode($spec)))->toThrow(InvalidArgumentException::class);
});

test('MCP can update only the targeted interactive block with a current version', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $spec = ['root' => 'text', 'state' => (object) [], 'elements' => ['text' => ['type' => 'Text', 'props' => ['text' => 'Vorher']]]];
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Interaktiv']);
    $article->document()->create(['content' => [['id' => 'block1', 'type' => 'interactive', 'schemaVersion' => 1, 'spec' => $spec, 'children' => [['text' => '']]]]]);
    $spec['elements']['text']['props']['text'] = 'Nachher';
    $request = ['document_id' => $article->id, 'content_version' => $article->document->content_version, 'operation' => 'replace_interactive', 'block_id' => 'block1', 'text' => json_encode($spec)];
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, [...$request, 'block_id' => 'missing'])->assertHasErrors();
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, [...$request, 'content_version' => 999])->assertHasErrors();
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, $request)->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_edit')->sole();
    expect($proposal->payload['content'][0]['id'])->toBe('block1')->and($proposal->payload['content'][0]['spec']['elements']['text']['props']['text'])->toBe('Nachher');
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    expect($article->document->fresh()->content[0]['spec']['elements']['text']['props']['text'])->toBe('Nachher');
});

test('MCP proposes lucide document icons and applies them only after approval', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Mit Icon', 'icon' => 'BookOpen',
    ])->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_create')->sole();
    expect($workspace->articles()->where('title', 'Mit Icon')->exists())->toBeFalse();
    $this->actingAs($user)->get(route('inbox.index', ['item' => $proposal->id]))->assertOk()->assertInertia(fn ($page) => $page->where('selected.proposed_icon', 'BookOpen'));
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    $article = $workspace->articles()->where('title', 'Mit Icon')->sole();
    expect($article->icon)->toBe('BookOpen')->and($article->icon_type)->toBe('lucide');
    TheophilusServer::actingAs($oauthUser)->tool(ReadDocument::class, ['document_id' => $article->id])->assertOk()->assertSee('BookOpen');
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, [
        'document_id' => $article->id, 'content_version' => $article->document->content_version, 'operation' => 'set_icon', 'icon' => 'Church',
    ])->assertOk();
    expect($article->fresh()->icon)->toBe('BookOpen');
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_edit')->sole();
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    expect($article->fresh()->icon)->toBe('Church')->and($article->fresh()->icon_type)->toBe('lucide');
});

test('MCP rejects invalid icons and protects manually changed document icons', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    [, $foreign] = mcpUser();
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => 'Dokument', 'icon' => 'Book', 'icon_type' => 'lucide']);
    $article->document()->create(['content' => []]);
    $request = ['document_id' => $article->id, 'content_version' => $article->document->content_version, 'operation' => 'set_icon'];
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, $request)->assertHasErrors();
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, [...$request, 'icon' => 'NonexistentIcon'])->assertHasErrors();
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, ['workspace_id' => $foreign->id, 'title' => 'Fremd', 'icon' => 'BookOpen'])->assertHasErrors();
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, [...$request, 'icon' => 'Church'])->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_edit')->sole();
    $article->update(['icon' => 'Heart']);
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertSessionHasErrors('proposal');
    expect($article->fresh()->icon)->toBe('Heart')->and(InboxItem::query()->whereKey($proposal->id)->exists())->toBeTrue();
});

test('MCP accepts configured progress elements with a data binding', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $spec = ['root' => 'progress', 'state' => ['done' => 3], 'elements' => [
        'progress' => ['type' => 'Progress', 'props' => ['label' => 'Fortschritt', 'value' => ['$state' => '/done'], 'max' => 4, 'color' => 'blue', 'showValue' => false]],
    ]];

    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Fortschritt', 'format' => 'interactive', 'text' => json_encode($spec),
    ])->assertOk();

    $proposal = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_create')->sole();
    expect($proposal->payload['content'][0]['spec']['elements']['progress']['props']['color'])->toBe('blue');
});

test('MCP accepts a gauge with a calculated value and rejects an invalid binding', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $spec = ['root' => 'gauge', 'state' => ['amount' => 25], 'elements' => [
        'gauge' => ['type' => 'Gauge', 'props' => ['label' => 'Auslastung', 'value' => ['$computed' => 'multiply', 'args' => ['value' => ['$state' => '/amount'], 'factor' => 2]], 'max' => 100]],
    ]];
    $request = ['workspace_id' => $workspace->id, 'title' => 'Gauge', 'format' => 'interactive'];

    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [...$request, 'text' => json_encode($spec)])->assertOk();
    $spec['elements']['gauge']['props']['value']['args']['value']['$state'] = '/missing';
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [...$request, 'text' => json_encode($spec)])->assertHasErrors();

    expect(InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_create')->count())->toBe(1);
});

test('MCP validates chained bounded collection expressions and constants', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $state = fn (string $name): array => ['$state' => '/'.$name];
    $binary = fn (string $operation, mixed $value, mixed $factor): array => ['$computed' => $operation, 'args' => ['value' => $value, 'factor' => $factor]];
    $range = $binary('range', 0, $state('length'));
    $map = ['$computed' => 'map', 'args' => ['value' => $range, 'context' => $state('multiplier'), 'expression' => json_encode($binary('multiply', $state('item'), $state('context')))]];
    $filter = ['$computed' => 'filter', 'args' => ['value' => $map, 'expression' => json_encode($binary('greater', $state('item'), 3))]];
    $reduce = ['$computed' => 'reduce', 'args' => ['value' => $filter, 'initial' => 0, 'expression' => json_encode($binary('add', $state('acc'), $state('item')))]];
    $spec = ['root' => 'root', 'state' => ['length' => 5, 'multiplier' => 2], 'elements' => [
        'root' => ['type' => 'Stack', 'props' => (object) [], 'children' => ['list', 'total', 'constant']],
        'list' => ['type' => 'Repeat', 'props' => ['label' => 'Liste', 'items' => $filter]],
        'total' => ['type' => 'Result', 'props' => ['label' => 'Summe', 'value' => $reduce]],
        'constant' => ['type' => 'Result', 'props' => ['label' => 'Pi', 'value' => ['$computed' => 'pi', 'args' => (object) []]]],
    ]];
    $request = ['workspace_id' => $workspace->id, 'title' => 'Berechnungen', 'format' => 'interactive'];

    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [...$request, 'text' => json_encode($spec)])->assertOk();
    $spec['elements']['list']['props']['items']['args']['expression'] = json_encode($state('missing'));
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [...$request, 'text' => json_encode($spec)])->assertHasErrors();

    expect(InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_create')->count())->toBe(1);
});

test('MCP creates math and chemistry as editable LaTeX blocks', function () {
    [$user, $workspace, $oauthUser] = mcpUser();
    $reaction = '\\ce{2H2 + O2 -> 2H2O}';
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Formeln', 'format' => 'latex', 'text' => $reaction,
    ])->assertOk();
    $proposal = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_create')->sole();
    expect($proposal->payload['content'][0])->toMatchArray(['type' => 'equation', 'texExpression' => $reaction, 'children' => [['text' => '']]]);
    $this->actingAs($user)->post(route('inbox.approve', $proposal))->assertRedirect();
    $article = $workspace->articles()->where('title', 'Formeln')->sole();

    $markdown = "```math\nE=mc^2\n```\n\n```chemistry\n{$reaction}\n```\n\n```text\nplain code\n```";
    TheophilusServer::actingAs($oauthUser)->tool(EditDocument::class, [
        'document_id' => $article->id, 'content_version' => 1, 'operation' => 'append', 'format' => 'markdown', 'text' => $markdown,
    ])->assertOk();
    $edit = InboxItem::query()->where('recipient_id', $user->id)->where('type', 'mcp_edit')->sole();
    expect($edit->payload['content'][1])->toMatchArray(['type' => 'equation', 'texExpression' => 'E=mc^2'])
        ->and($edit->payload['content'][2])->toMatchArray(['type' => 'equation', 'texExpression' => $reaction])
        ->and($edit->payload['content'][3])->toMatchArray(['type' => 'code_block', 'lang' => 'text']);
    $this->actingAs($user)->post(route('inbox.approve', $edit))->assertRedirect();
    expect($article->document->fresh()->content[2]['texExpression'])->toBe($reaction);
    TheophilusServer::actingAs($oauthUser)->tool(CreateDocument::class, [
        'workspace_id' => $workspace->id, 'title' => 'Leer', 'format' => 'latex', 'text' => ' ',
    ])->assertHasErrors();
});

test('personal MCP permissions are opt-in and limited to the current account', function () {
    [$user, , $oauth] = mcpUser();
    [$other] = mcpUser();
    $server = TheophilusServer::actingAs($oauth);
    foreach ([ListIdeas::class, ListTasks::class, ReadIdea::class, ReadTask::class, CreateIdea::class, CreateTask::class] as $tool) {
        $server->tool($tool, ['title' => 'Test', 'text' => 'Test'])->assertHasErrors();
    }
    $url = route('settings.mcp.personal');
    $this->actingAs($user)->patchJson($url, ['permission' => 'is_admin', 'enabled' => true])->assertUnprocessable();
    $this->patch($url, ['permission' => 'mcp_tasks_read', 'enabled' => true, 'user_id' => $other->id])->assertRedirect();
    expect($other->refresh()->mcp_tasks_read)->toBeFalse();
    $this->get(route('settings.mcp.index'))->assertInertia(fn ($page) => $page->where('personal.mcp_tasks_read', true)->where('personal.mcp_tasks_create', false));
    TheophilusServer::actingAs($oauth)->tool(ListTasks::class)->assertOk();
    TheophilusServer::actingAs($oauth)->tool(ListIdeas::class)->assertHasErrors();
    TheophilusServer::actingAs($oauth)->tool(CreateTask::class, ['title' => 'Denied'])->assertHasErrors();
    $user->forceFill(['mcp_tasks_read' => false])->save();
    TheophilusServer::actingAs($oauth)->tool(ListTasks::class)->assertHasErrors();
});

test('personal MCP creates tasks and projects directly and isolates their search and checklist', function () {
    [$user, , $oauth] = mcpUser();
    [$other, , $foreign] = mcpUser();
    $user->forceFill(['mcp_tasks_create' => true])->save();
    TheophilusServer::actingAs($oauth)->tool(CreateTask::class, ['title' => 'Plain'])->assertOk();
    TheophilusServer::actingAs($oauth)->tool(CreateTask::class, ['title' => 'Trip', 'due_date' => '2027-01-03', 'due_time' => '11:30', 'timezone' => 'Europe/Vienna', 'subtasks' => ['Book train', 'Pack'], 'user_id' => $other->id])->assertOk()->assertSee('created');
    $task = Task::query()->where('user_id', $user->id)->where('title', 'Trip')->sole();
    expect($task->subtasks->pluck('title')->all())->toBe(['Book train', 'Pack']);
    expect(InboxItem::query()->count())->toBe(0);
    TheophilusServer::actingAs($oauth)->tool(ListTasks::class)->assertHasErrors();
    foreach ([$user, $other] as $owner) {
        $owner->forceFill(['mcp_tasks_read' => true])->save();
    }
    TheophilusServer::actingAs($oauth)->tool(ListTasks::class, ['query' => 'train', 'filter' => 'projects', 'due_until' => '2027-01-03'])->assertOk()->assertSee('Trip')->assertDontSee('Plain');
    TheophilusServer::actingAs($oauth)->tool(ReadTask::class, ['task_id' => $task->id])->assertOk()->assertSee('Pack')->assertSee('2027-01-03');
    TheophilusServer::actingAs($foreign)->tool(ListTasks::class, ['query' => 'train'])->assertOk()->assertDontSee('Trip');
    TheophilusServer::actingAs($foreign)->tool(ReadTask::class, ['task_id' => $task->id])->assertHasErrors();
    TheophilusServer::actingAs($oauth)->tool(CreateTask::class, ['title' => 'Bad', 'due_time' => '11:00'])->assertHasErrors();
    TheophilusServer::actingAs($oauth)->tool(CreateTask::class, ['title' => 'Bad', 'subtasks' => ['']])->assertHasErrors();
    expect(Task::query()->count())->toBe(2);
});

test('MCP saves ideas as native paragraphs and limits search and read to the owner', function () {
    [$user, , $oauth] = mcpUser();
    [$other, , $foreign] = mcpUser();
    $user->forceFill(['mcp_ideas_create' => true])->save();
    TheophilusServer::actingAs($oauth)->tool(CreateIdea::class, ['text' => "Opening\nSecond line", 'user_id' => $other->id])->assertOk()->assertSee('created');
    $idea = Idea::query()->where('user_id', $user->id)->sole();
    expect($idea->title)->toBe('Opening')->and($idea->content[1]['children'][0]['text'])->toBe('Second line');
    expect(InboxItem::query()->count())->toBe(0);
    TheophilusServer::actingAs($oauth)->tool(ReadIdea::class, ['idea_id' => $idea->id])->assertHasErrors();
    foreach ([$user, $other] as $owner) {
        $owner->forceFill(['mcp_ideas_read' => true])->save();
    }
    TheophilusServer::actingAs($oauth)->tool(ListIdeas::class, ['query' => 'Second'])->assertOk()->assertSee('Opening');
    TheophilusServer::actingAs($oauth)->tool(ReadIdea::class, ['idea_id' => $idea->id])->assertOk()->assertSee('Second line');
    TheophilusServer::actingAs($foreign)->tool(ListIdeas::class, ['query' => 'Second'])->assertOk()->assertDontSee('Opening');
    TheophilusServer::actingAs($foreign)->tool(ReadIdea::class, ['idea_id' => $idea->id])->assertHasErrors();
    TheophilusServer::actingAs($foreign)->tool(CreateIdea::class, ['text' => 'Denied'])->assertHasErrors();
    TheophilusServer::actingAs($oauth)->tool(CreateIdea::class, ['text' => '  '])->assertHasErrors();
    expect(Idea::query()->count())->toBe(1);
});
