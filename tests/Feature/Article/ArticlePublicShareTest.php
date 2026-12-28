<?php

use App\Actions\SaveArticleDocument;
use App\Models\Article;
use App\Models\ArticlePublicShare;
use App\Models\MediaAsset;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;

function publicShareFixture(): array
{
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'share-workspace']);
    $owner = User::factory()->create();
    $workspace->members()->attach($owner, ['role' => 'owner']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Geteilte Seite', 'created_by' => $owner->id, 'updated_by' => $owner->id]);
    $article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Öffentlicher Inhalt']]]]]);

    return [$workspace, $owner, $article];
}

test('workspace editors can create and revoke a public read only link', function () {
    [$workspace, $owner, $article] = publicShareFixture();
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $url = route('articles.public-share.store', [$workspace, $article]);
    $this->actingAs($viewer)->postJson($url)->assertForbidden();
    $result = $this->actingAs($owner)->postJson($url)->assertOk()->assertJsonPath('share.hasPassword', false);
    $link = $result->json('share.url');
    $share = ArticlePublicShare::query()->firstOrFail();
    expect($share->getRawOriginal('token'))->not->toBe($share->token);
    auth()->logout();
    $this->get($link)->assertOk()->assertHeader('Referrer-Policy', 'no-referrer')->assertInertia(fn (Assert $page) => $page->component('shared-pages/show')->where('article.title', 'Geteilte Seite')->where('content.0.children.0.text', 'Öffentlicher Inhalt'));
    $this->actingAs($owner)->deleteJson(route('articles.public-share.destroy', [$workspace, $article]))->assertOk();
    auth()->logout();
    $this->get($link)->assertNotFound();
});

test('password protects content and changing it invalidates an unlocked session', function () {
    [$workspace, $owner, $article] = publicShareFixture();
    $store = route('articles.public-share.store', [$workspace, $article]);
    $result = $this->actingAs($owner)->postJson($store, ['password' => 'geheim'])->assertOk()->assertJsonPath('share.hasPassword', true);
    $link = $result->json('share.url');
    expect(Hash::check(hash('sha256', 'geheim'), ArticlePublicShare::query()->firstOrFail()->password_hash))->toBeTrue();
    auth()->logout();
    $this->get($link)->assertOk()->assertInertia(fn (Assert $page) => $page->component('shared-pages/unlock')->missing('content'));
    $this->post($link, ['password' => 'falsch'])->assertSessionHasErrors('password');
    $this->post($link, ['password' => 'geheim'])->assertRedirect($link);
    $this->get($link)->assertInertia(fn (Assert $page) => $page->component('shared-pages/show'));
    $this->actingAs($owner)->postJson($store, ['password' => 'neu'])->assertOk();
    auth()->logout();
    $this->get($link)->assertInertia(fn (Assert $page) => $page->component('shared-pages/unlock'));
});

test('a public link only serves images referenced in its own document and requires its password', function () {
    Storage::fake('local');
    [$workspace, $owner, $article] = publicShareFixture();
    $image = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => $article->id, 'uploaded_by' => $owner->id, 'path' => 'images/a.png', 'mime_type' => 'image/png']);
    $other = MediaAsset::factory()->create(['workspace_id' => $workspace->id, 'article_id' => $article->id, 'uploaded_by' => $owner->id, 'path' => 'images/b.png', 'mime_type' => 'image/png']);
    Storage::disk('local')->put('images/a.png', 'image');
    Storage::disk('local')->put('images/b.png', 'other');
    $article->document->update(['content' => [['type' => 'img', 'asset_id' => $image->id, 'children' => [['text' => '']]]]]);
    $link = $this->actingAs($owner)->postJson(route('articles.public-share.store', [$workspace, $article]), ['password' => 'geheim'])->json('share.url');
    $token = basename($link);
    auth()->logout();
    $imageUrl = route('shared-pages.image', [$token, $image]);
    $this->get($imageUrl)->assertForbidden();
    $this->post($link, ['password' => 'geheim'])->assertRedirect();
    $this->get($imageUrl)->assertOk();
    $this->get(route('shared-pages.image', [$token, $other]))->assertNotFound();
    $this->actingAs($owner)->deleteJson(route('articles.public-share.destroy', [$workspace, $article]));
    auth()->logout();
    $this->get($imageUrl)->assertNotFound();
});

test('linked files are available only while the link is unlocked and only when referenced', function () {
    Storage::fake('local');
    [$workspace, $owner, $article] = publicShareFixture();
    $file = WorkspaceFile::factory()->create(['workspace_id' => $workspace->id, 'uploaded_by' => $owner->id, 'path' => 'files/a.pdf']);
    $other = WorkspaceFile::factory()->create(['workspace_id' => $workspace->id, 'uploaded_by' => $owner->id, 'path' => 'files/b.pdf']);
    Storage::disk('local')->put('files/a.pdf', 'file');
    Storage::disk('local')->put('files/b.pdf', 'other');
    $article->document->update(['content' => [['type' => 'file', 'file_id' => $file->id, 'children' => [['text' => '']]]]]);
    $link = $this->actingAs($owner)->postJson(route('articles.public-share.store', [$workspace, $article]), ['password' => '0'])->json('share.url');
    $token = basename($link);
    auth()->logout();
    $fileUrl = route('shared-pages.file', [$token, $file]);
    $this->get($fileUrl)->assertForbidden();
    $this->post($link, ['password' => '0'])->assertRedirect();
    $this->get($fileUrl)->assertOk()->assertDownload('Dokument.pdf');
    $this->get(route('shared-pages.file', [$token, $other]))->assertNotFound();
    $this->actingAs($owner)->deleteJson(route('articles.public-share.destroy', [$workspace, $article]));
    auth()->logout();
    $this->get($fileUrl)->assertNotFound();
});

test('an empty document can be shared without a saved document body', function () {
    [$workspace, $owner, $article] = publicShareFixture();
    $article->document()->delete();
    $link = $this->actingAs($owner)->postJson(route('articles.public-share.store', [$workspace, $article]))->json('share.url');
    auth()->logout();

    $this->get($link)->assertOk()->assertInertia(fn (Assert $page) => $page->component('shared-pages/show')->where('content', []));
});

test('shared pages include only their visible block notes after the password is entered', function () {
    [$workspace, $owner, $article] = publicShareFixture();
    $article->document()->update(['content' => [['id' => 'block-1', 'type' => 'p', 'children' => [['text' => 'Text']]]]]);
    $note = $article->comments()->forceCreate(['workspace_id' => $workspace->id, 'author_id' => $owner->id, 'block_id' => 'block-1', 'body' => 'Eine Randnotiz', 'annotation_color' => 'blue']);
    $article->comments()->forceCreate(['workspace_id' => $workspace->id, 'author_id' => $owner->id, 'block_id' => 'block-1', 'body' => 'Privater Kommentar', 'annotation_color' => null]);
    $article->comments()->forceCreate(['workspace_id' => $workspace->id, 'author_id' => $owner->id, 'block_id' => 'deleted', 'body' => 'Verwaiste Notiz', 'annotation_color' => 'red']);
    $other = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Andere Seite', 'created_by' => $owner->id, 'updated_by' => $owner->id]);
    $other->comments()->forceCreate(['workspace_id' => $workspace->id, 'author_id' => $owner->id, 'block_id' => 'block-1', 'body' => 'Andere Seite', 'annotation_color' => 'red']);
    $link = $this->actingAs($owner)->postJson(route('articles.public-share.store', [$workspace, $article]), ['password' => 'geheim'])->json('share.url');
    auth()->logout();

    $this->get($link)->assertInertia(fn (Assert $page) => $page->component('shared-pages/unlock')->missing('annotations'));
    $this->post($link, ['password' => 'geheim'])->assertRedirect();
    $this->get($link)->assertInertia(fn (Assert $page) => $page->component('shared-pages/show')
        ->has('annotations', 1)->where('annotations.0.id', $note->id)->where('annotations.0.block_id', 'block-1')
        ->where('annotations.0.body', 'Eine Randnotiz')->where('annotations.0.annotation_color', 'blue')
        ->missing('annotations.0.author_id'));
});

test('shared entries resolve nested blocks and only send visible rows, operands and formula results', function () {
    [$workspace, $owner, $article] = publicShareFixture();
    $collection = $workspace->collections()->create(['name' => 'Recipes']);
    $article->forceFill(['collection_id' => $collection->id])->save();
    $number = $collection->properties()->create(['name' => 'Servings', 'key' => 'servings', 'type' => 'number']);
    $secret = $collection->properties()->create(['name' => 'Internal notes', 'key' => 'notes', 'type' => 'text']);
    $formula = $collection->properties()->create(['name' => 'Double', 'key' => 'double', 'type' => 'formula']);
    $formula->formula()->forceCreate(['expression' => "prop($number->id) * 2", 'result_type' => 'auto']);
    $list = $collection->properties()->create(['name' => 'List', 'key' => 'list', 'type' => 'repeater', 'configuration' => ['fields' => [
        ['key' => 'amount', 'type' => 'number', 'label' => 'Amount', 'variable_unit' => true],
        ['key' => 'cost', 'type' => 'number', 'label' => 'Private cost'],
        ['key' => 'total', 'type' => 'formula', 'label' => 'Total', 'expression' => 'amount * cost'],
    ]]]);
    $article->propertyValues()->forceCreate(['property_id' => $number->id, 'value_number' => 4]);
    $article->propertyValues()->forceCreate(['property_id' => $secret->id, 'value_text' => 'private note']);
    $article->propertyValues()->forceCreate(['property_id' => $list->id, 'value_text' => '[{"amount":3,"_unit_amount":"g","cost":9}]']);
    $article->document()->update(['content' => [['type' => 'column_group', 'children' => [['type' => 'column', 'children' => [
        ['type' => 'property_block', 'propertyId' => $list->id, 'display' => 'list', 'hiddenFields' => ['cost'], 'calculation' => true, 'calculationField' => 'amount', 'operation' => 'scale', 'operandPropertyId' => $number->id],
        ['type' => 'property_block', 'propertyId' => $formula->id],
    ]]]]]]);
    $store = route('articles.public-share.store', [$workspace, $article]);
    $link = $this->actingAs($owner)->postJson($store)->assertOk()->assertJsonPath('share.showProperties', false)->json('share.url');
    auth()->logout();
    $response = $this->get($link)->assertOk()->assertDontSee('private note')->assertDontSee('Private cost')->assertDontSee('amount * cost');
    $response->assertInertia(fn (Assert $page) => $page->has('sharedProperties.properties', 3)->where("sharedProperties.entry.formula_results.$formula->id.value", 8)
        ->where('sharedProperties.entry.property_values', function ($values) use ($list) {
            $row = json_decode(collect($values)->firstWhere('property_id', $list->id)['value_text'], true)[0];

            return $row === ['amount' => 3, '_unit_amount' => 'g', 'total' => 27];
        }));
    $this->actingAs($owner)->postJson($store, ['show_properties' => true])->assertOk();
    auth()->logout();
    $this->get($link)->assertOk()->assertSee('private note')->assertInertia(fn (Assert $page) => $page->where('sharedProperties.canEdit', false)->has('sharedProperties.properties', 4));
});

test('direct shares have independent property visibility and cannot expose more by editing a block', function () {
    [$workspace,$owner,$article] = publicShareFixture();
    $collection = $workspace->collections()->create(['name' => 'Recipes']);
    $article->forceFill(['collection_id' => $collection->id])->save();
    $private = $collection->properties()->create(['name' => 'Notes', 'key' => 'notes', 'type' => 'text']);
    $article->propertyValues()->forceCreate(['property_id' => $private->id, 'value_text' => 'private note']);
    foreach ([false, true] as $all) {
        $recipient = User::factory()->create();
        $this->actingAs($owner)->postJson(route('articles.shares.store', [$workspace, $article]), ['user_id' => $recipient->id, 'permission' => 'edit', 'show_properties' => $all])->assertOk();
        $response = $this->actingAs($recipient)->get(route('articles.show', [$workspace, $article]))->assertOk();
        if ($all) {
            $response->assertInertia(fn (Assert $page) => $page->where('propertyInspector.canEdit', false)->where('propertyInspector.entry.property_values.0.value_text', 'private note'));
        } else {
            $response->assertDontSee('private note');
            expect(fn () => app(SaveArticleDocument::class)->handle($article, $recipient, ['content_version' => 1, 'content' => [['type' => 'property_block', 'propertyId' => $private->id]]]))->toThrow(ValidationException::class);
        }
    }
});

test('changing visibility preserves the password and resolves only current selected catalog items', function () {
    [$workspace,$owner,$article] = publicShareFixture();
    $collection = $workspace->collections()->create(['name' => 'Trips']);
    $article->forceFill(['collection_id' => $collection->id])->save();
    $country = $collection->properties()->create(['name' => 'Country', 'key' => 'country', 'type' => 'catalog', 'configuration' => ['catalog_id' => 'countries']]);
    $value = $article->propertyValues()->forceCreate(['property_id' => $country->id, 'value_text' => 'AT']);
    $store = route('articles.public-share.store', [$workspace, $article]);
    $link = $this->actingAs($owner)->postJson($store, ['password' => 'private'])->json('share.url');
    $this->postJson($store, ['show_properties' => true])->assertJsonPath('share.hasPassword', true);
    auth()->logout();
    $this->get($link)->assertInertia(fn (Assert $page) => $page->component('shared-pages/unlock')->missing('sharedProperties'));
    $this->post($link, ['password' => 'private'])->assertRedirect();
    $this->get($link)->assertInertia(fn (Assert $page) => $page->has('sharedProperties.catalogs.countries.items', 1)->where('sharedProperties.catalogs.countries.items.AT.image', '/build/countries/AT.svg')->missing('sharedProperties.catalogs.countries.items.AT.search'));
    $value->update(['value_text' => 'DE']);
    $this->get($link)->assertInertia(fn (Assert $page) => $page->has('sharedProperties.catalogs.countries.items.DE')->missing('sharedProperties.catalogs.countries.items.AT'));
    $this->actingAs($owner)->postJson($store, ['show_properties' => false])->assertJsonPath('share.hasPassword', true);
    $this->get($link)->assertInertia(fn (Assert $page) => $page->where('sharedProperties', null));
});
