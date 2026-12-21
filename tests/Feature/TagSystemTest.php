<?php

use App\Models\Article;
use App\Models\InboxItem;
use App\Models\Tag;
use App\Models\TagLink;
use App\Models\Task;
use App\Models\User;
use App\Services\PdfBlockRenderer;
use Illuminate\Support\Facades\DB;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->reader = User::factory()->create();
    $this->editor = User::factory()->create();
    $this->space = $this->owner->workspaces()->firstOrFail();
    $this->space->members()->attach($this->reader, ['role' => 'viewer']);
    $this->space->members()->attach($this->editor, ['role' => 'editor']);
    $this->article = Article::factory()->create(['title' => 'Europa', 'workspace_id' => $this->space->id]);
    $this->url = '/tag-links/'.$this->article->id;
    $this->fields = ['name' => 'Mission', 'icon' => 'Book', 'color' => 'blue'];
    $this->actingAs($this->owner);
});

function tagParagraph(string $text): array
{
    return [['type' => 'p', 'id' => 'block-1', 'children' => [['text' => $text]]]];
}

test('tag scopes isolate equal names and enforce creation, assignment and deletion roles', function () {
    $data = $this->fields + ['scope' => 'workspace', 'workspace_id' => $this->space->id];
    $this->actingAs($this->reader)->postJson('/tags', $data)->assertForbidden();
    $id = $this->actingAs($this->editor)->postJson('/tags', $data)->assertOk()->json('id');
    $this->postJson('/tags', $data)->assertUnprocessable();
    $this->patchJson('/tags/'.$id, [...$this->fields, 'color' => 'red'])->assertOk();
    $this->deleteJson('/tags/'.$id)->assertForbidden();
    $this->postJson($this->url, ['tag_id' => $id, 'kind' => 'article'])->assertOk();
    $this->actingAs($this->reader)->postJson($this->url, ['tag_id' => $id, 'kind' => 'article'])->assertForbidden();
    $personal = $this->postJson('/tags', $this->fields + ['scope' => 'personal'])->assertOk()->json('id');
    $this->postJson($this->url, ['tag_id' => $personal, 'kind' => 'article'])->assertOk();
    $this->getJson('/tags/catalog')->assertJsonCount(2, 'tags');
    $this->postJson('/tag-links/query', ['articles' => [$this->article->id]])->assertJsonCount(2);
    $this->actingAs($this->owner)->postJson('/tag-links/query', ['articles' => [$this->article->id]])->assertJsonCount(1);
    $this->get('/tags/'.$personal)->assertNotFound();
    $this->deleteJson('/tags/'.$id)->assertNoContent();
    $this->postJson('/tags', $this->fields + ['scope' => 'global'])->assertForbidden();
    $admin = User::factory()->create(['is_admin' => true]);
    $gid = $this->actingAs($admin)->postJson('/tags', $this->fields + ['scope' => 'global'])->assertOk()->json('id');
    $this->postJson($this->url, ['tag_id' => $gid, 'kind' => 'article'])->assertForbidden();
    $this->actingAs($this->owner)->postJson($this->url, ['tag_id' => $gid, 'kind' => 'article'])->assertOk();
    $this->get('/tags')->assertOk();
    $this->article->forceFill(['icon_type' => 'emoji', 'icon' => '📖'])->save();
    $this->get('/tags/'.$gid)->assertInertia(fn ($page) => $page->has('hits', 1)->where('hits.0.workspace_id', $this->space->id)
        ->where('hits.0.icon_type', 'emoji')->where('hits.0.icon', '📖')->where('hits.0.icon_url', null));
    $this->article->forceFill(['icon_type' => 'upload', 'icon' => null])->save();
    $this->get('/tags/'.$gid)->assertInertia(fn ($page) => $page->where('hits.0.icon_url', fn ($url) => str_starts_with($url, route('articles.icon.show', [$this->space, $this->article], false).'?v=')));
    $this->actingAs($admin)->get('/tags/'.$gid)->assertInertia(fn ($page) => $page->has('hits', 0));
});

test('private quotes follow edits, survive orphaning and reattach without modifying the document', function () {
    $doc = $this->article->document()->create(['content' => tagParagraph('Ä Mission'), 'content_version' => 2]);
    $id = $this->actingAs($this->reader)->postJson('/tags', $this->fields + ['scope' => 'personal'])->json('id');
    $target = ['tag_id' => $id, 'kind' => 'text', 'block_id' => 'block-1', 'excerpt' => 'Mission', 'position' => 2];
    $link = $this->postJson($this->url, $target)->assertOk()->json('id');
    $this->postJson($this->url, $target)->assertJsonPath('id', $link);
    expect($doc->fresh()->content_version)->toBe(2);
    $this->actingAs($this->owner)->postJson('/tag-links/query', ['articles' => [$this->article->id], 'document' => true])->assertJsonCount(0);
    $proposal = fn (string $text, int $version) => InboxItem::create(['recipient_id' => $this->owner->id, 'workspace_id' => $this->space->id, 'article_id' => $this->article->id, 'type' => 'mcp_edit', 'title' => 'Edit', 'payload' => ['content' => tagParagraph($text), 'base_version' => $version]]);
    $this->delete(route('inbox.destroy', $proposal('Gelöscht', 2)))->assertRedirect();
    $this->postJson(route('inbox.approve', $proposal('Veraltet', 1)))->assertUnprocessable();
    expect(TagLink::find($link)->orphan)->toBeFalse();
    $this->post(route('inbox.approve', $proposal('Die Mission', 2)), ['open_after' => false])->assertRedirect();
    expect(TagLink::find($link)->position)->toBe(4);
    $this->post(route('inbox.approve', $proposal('Neuer Text', 3)), ['open_after' => false])->assertRedirect();
    $this->actingAs($this->reader)->get('/tags/'.$id)->assertInertia(fn ($page) => $page->where('hits.0.orphan', true)->where('hits.0.excerpt', 'Mission'));
    $this->postJson($this->url, [...$target, 'reattach' => $link, 'excerpt' => 'Text', 'position' => 6])->assertOk();
    expect(TagLink::sole()->excerpt)->toBe('Text');
    $doc->refresh()->update(['content' => tagParagraph('Text und Text')]);
    expect(TagLink::sole()->orphan)->toBeTrue();
    $this->space->members()->detach($this->reader);
    $this->get('/tags/'.$id)->assertInertia(fn ($page) => $page->has('hits', 0));
    $this->postJson('/tag-links/query', ['articles' => [$this->article->id], 'document' => true])->assertJsonCount(0);
});

test('collection tags reuse the article and reject a second column', function () {
    $c = $this->space->collections()->create(['name' => 'Lesen']);
    $this->article->forceFill(['collection_id' => $c->id])->save();
    $url = route('collections.properties.store', [$this->space, $c]);
    $this->post($url, ['name' => 'Tags', 'type' => 'tags'])->assertSessionHasNoErrors();
    $this->postJson($url, ['name' => 'Mehr', 'type' => 'tags'])->assertUnprocessable();
    $id = $this->postJson('/tags', $this->fields + ['scope' => 'personal'])->json('id');
    $this->postJson($this->url, ['tag_id' => $id, 'kind' => 'article'])->assertOk();
    $this->delete(route('collections.properties.destroy', [$this->space, $c, $c->properties()->sole()]))->assertRedirect();
    expect(TagLink::sole()->tag_id)->toBe($id);
});

test('task tag migration preserves private owners and task assignments through rollback and reapplication', function () {
    $migration = require database_path('migrations/2026_12_21_190000_unify_tags.php');
    $migration->down();
    foreach ([$this->owner, $this->reader] as $u) {
        $task = Task::factory()->create(['user_id' => $u->id]);
        $id = DB::table('task_tags')->insertGetId(['name' => 'Mission', 'user_id' => $u->id, 'color' => 'blue']);
        DB::table('task_task_tag')->insert(['task_tag_id' => $id, 'task_id' => $task->id]);
    }
    $migration->up();
    $migration->down();
    $migration->up();
    expect(Tag::count())->toBe(2);
    $tag = $task->tags()->sole();
    expect($tag->user_id)->toBe($this->reader->id)->and($tag->color)->toBe('blue')->and($tag->icon)->toBe('Tag');
    $this->actingAs($this->reader)->get('/tags/'.$tag->id)->assertInertia(fn ($page) => $page->where('hits.0.kind', 'task'));
});

test('inline labels are limited to the workspace, retain multiple hits and reflect renames on export', function () {
    $id = $this->postJson('/tags', $this->fields + ['scope' => 'workspace', 'workspace_id' => $this->space->id])->json('id');
    $private = $this->postJson('/tags', $this->fields + ['scope' => 'personal'])->json('id');
    $content = fn ($key) => [['type' => 'p', 'id' => 'first', 'children' => [
        ['text' => 'Die ', 'tagColor' => 'blue'], ['type' => 'tag_label', 'tagId' => $key, 'label' => 'Mission', 'children' => [['text' => '']]],
        ['text' => ' und '], ['type' => 'tag_label', 'tagId' => $key, 'label' => 'Mission', 'children' => [['text' => '']]], ['text' => '!'],
    ]]];
    $url = route('articles.update', [$this->space, $this->article]);
    $this->patchJson($url, ['content' => $content($private), 'content_version' => 1])->assertUnprocessable();
    $this->patchJson($url, ['content' => $content($id), 'content_version' => 1])->assertOk();
    $this->postJson($this->url, ['tag_id' => $id, 'kind' => 'block', 'block_id' => 'first'])->assertOk();
    $this->patchJson('/tags/'.$id, [...$this->fields, 'name' => 'Theologie'])->assertOk();
    $this->get('/tags/'.$id)->assertInertia(fn ($page) => $page->has('hits', 3)
        ->where('hits', fn ($hits) => collect($hits)->pluck('url')->unique()->count() === 3));
    $pdf = app(PdfBlockRenderer::class)->document($content($id), $this->article, $this->owner);
    expect($pdf)->toContain('Theologie')->not->toContain('Mission');
    $this->patchJson($url, ['content' => tagParagraph('Andere Stelle'), 'content_version' => 2])->assertOk();
    expect(TagLink::count())->toBe(0);
});

test('one tag query resolves many visible entries without returning private links from other accounts', function () {
    $tag = Tag::create(['user_id' => $this->owner->id, ...$this->fields]);
    $rows = Article::factory()->count(18)->create(['title' => 'Europa', 'workspace_id' => $this->space->id]);
    foreach ($rows as $article) {
        TagLink::create(['article_id' => $article->id, 'tag_id' => $tag->id, 'kind' => 'article']);
    }
    $this->getJson('/tags/catalog')->assertJsonFragment(['role' => 'owner', 'slug' => $this->space->slug])->assertJsonStructure(['workspaces' => [['icon', 'icon_type']]]);
    DB::enableQueryLog();
    $this->postJson('/tag-links/query', ['articles' => [$rows->first()->id]])->assertJsonCount(1);
    $single = count(DB::getQueryLog());
    DB::flushQueryLog();
    $this->postJson('/tag-links/query', ['articles' => $rows->modelKeys()])->assertJsonCount(18);
    expect(count(DB::getQueryLog()))->toBeLessThanOrEqual($single);
    DB::disableQueryLog();
    $this->actingAs($this->reader)->postJson('/tag-links/query', ['articles' => $rows->modelKeys()])->assertJsonCount(0);
    $this->getJson('/tags/catalog')->assertJsonMissing(['name' => 'Mission']);
});
