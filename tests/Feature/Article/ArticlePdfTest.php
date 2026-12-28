<?php

use App\Jobs\GenerateArticlePdf;
use App\Models\Article;
use App\Models\User;
use App\Models\Workspace;
use App\Services\ArticlePublicId;
use App\Services\PdfBlockRenderer;
use App\Services\PdfDocumentRenderer;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

beforeEach(function () {
    config(['cache.default' => 'array']);
    Storage::fake('local');
});

function pdfArticle(): array
{
    $workspace = Workspace::factory()->create(['name' => 'Workspace', 'slug' => 'workspace']);
    $user = User::factory()->create();
    $workspace->members()->attach($user, ['role' => 'owner']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'PDF Test', 'created_by' => $user->id, 'updated_by' => $user->id]);

    return [$workspace, $user, $article];
}

test('queues a private PDF export and only its owner can retrieve it', function () {
    Queue::fake();
    [$workspace, $user, $article] = pdfArticle();
    $other = User::factory()->create();
    $workspace->members()->attach($other, ['role' => 'editor']);
    $content = [['type' => 'p', 'children' => [['text' => 'Test']]]];
    $this->postJson(route('articles.pdf', [$workspace, $article]), ['content' => $content, 'font_family' => 'serif'])->assertUnauthorized();
    $response = $this->actingAs($user)->postJson(route('articles.pdf', [$workspace, $article]), ['content' => $content, 'font_family' => 'serif'])->assertAccepted();
    $id = $response->json('id');
    Queue::assertPushedOn('pdf', GenerateArticlePdf::class);
    $url = route('articles.pdf.status', [$workspace, $article, $id]);
    $this->actingAs($other)->getJson($url)->assertNotFound();
    $this->actingAs($user)->getJson($url)->assertOk()->assertJsonPath('status', 'pending');
    $state = Cache::get('pdf-export:'.$id);
    expect($state['content'])->toBe($content);
});

test('renders an actual PDF and removes the stored document content after the job', function () {
    [$workspace, $user, $article] = pdfArticle();
    $id = (string) Str::uuid();
    Cache::put('pdf-export:'.$id, ['status' => 'pending', 'user_id' => $user->id, 'article_id' => $article->id, 'font_family' => 'serif', 'content' => [
        ['type' => 'p', 'children' => [['text' => 'Hallo', 'bold' => true, 'markerColor' => 'yellow']]],
        ['type' => 'bible_reference', 'display' => 'inline', 'label' => 'Genesis 1,1', 'translation' => 'sch_esword', 'verses' => [['verse' => 1, 'text' => 'Am Anfang.']], 'children' => [['text' => '']]],
        ['type' => 'music', 'chordpro' => '[C]Hallo [G]Welt', 'children' => [['text' => '']]],
    ]], now()->addHour());
    (new GenerateArticlePdf($id, $article->id, $user->id))->handle(app(PdfDocumentRenderer::class));
    $state = Cache::get('pdf-export:'.$id);
    expect($state['status'])->toBe('ready')->and($state)->not->toHaveKey('content');
    expect(Storage::disk('local')->get('pdf-exports/'.$id.'.pdf'))->toStartWith('%PDF-');
    $this->actingAs($user)->get(route('articles.pdf.status', [$workspace, $article, $id, 'download' => 1]))->assertOk()->assertHeader('Content-Type', 'application/pdf');
});

test('PDF rendering escapes text and excludes non printable media', function () {
    [, $user, $article] = pdfArticle();
    $html = app(PdfBlockRenderer::class)->render([
        ['type' => 'p', 'children' => [['text' => '<script>']]],
        ['type' => 'media_embed', 'url' => 'https://example.test', 'children' => [['text' => '']]],
        ['type' => 'audio', 'children' => [['text' => '']]],
    ], $article, $user);
    expect($html)->toContain('&lt;script&gt;')->not->toContain('<script>')->not->toContain('example.test');
});

test('PDF rendering preserves and escapes inline formula source', function () {
    [, $user, $article] = pdfArticle();
    $html = app(PdfBlockRenderer::class)->render([
        ['type' => 'p', 'children' => [['text' => 'Formel: '], ['type' => 'inline_equation', 'texExpression' => 'x<y', 'children' => [['text' => '']]]]],
    ], $article, $user);
    expect($html)->toContain('Formel: x&lt;y')->not->toContain('x<y');
});

test('PDF rendering includes an escaped optional quote author', function () {
    [, $user, $article] = pdfArticle();
    $html = app(PdfBlockRenderer::class)->render([
        ['type' => 'blockquote', 'author' => 'A < B', 'children' => [['type' => 'p', 'children' => [['text' => 'Zitat']]]]],
        ['type' => 'blockquote', 'children' => [['type' => 'p', 'children' => [['text' => 'Ohne Autor']]]]],
    ], $article, $user);

    expect($html)->toContain('Zitat', '— A &lt; B', 'Ohne Autor')
        ->not->toContain('A < B')
        ->and(substr_count($html, '—'))->toBe(1);
});

test('renders annotations and block markers together', function () {
    [, $user, $article] = pdfArticle();
    $article->comments()->forceCreate(['workspace_id' => $article->workspace_id, 'author_id' => $user->id, 'block_id' => 'block-1', 'body' => 'Hinweis', 'annotation_color' => 'blue']);
    $html = app(PdfBlockRenderer::class)->document([
        ['id' => 'block-1', 'type' => 'p', 'blockMarker' => ['type' => 'lucide', 'icon' => 'Bookmark', 'color' => 'red'], 'children' => [['text' => 'Text', 'markerColor' => 'yellow']]],
    ], $article, $user);
    expect($html)->toContain('Hinweis', '#1e40af', '#991b1b', '#fef08a', '<svg');
});

test('a failed export clears its document data and reports failure', function () {
    [, $user, $article] = pdfArticle();
    $id = (string) Str::uuid();
    Cache::put('pdf-export:'.$id, ['status' => 'pending', 'user_id' => $user->id, 'article_id' => $article->id, 'font_family' => 'normal', 'content' => [['text' => 'secret']]], now()->addHour());
    (new GenerateArticlePdf($id, $article->id, $user->id))->failed(new RuntimeException('failed'));
    $state = Cache::get('pdf-export:'.$id);
    expect($state['status'])->toBe('failed')->and($state)->not->toHaveKey('content');
});

test('renders only references to blocks the user can view', function () {
    [$workspace, $user, $article] = pdfArticle();
    $other = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Ziel', 'created_by' => $user->id, 'updated_by' => $user->id, 'public_uuid' => (string) Str::uuid()]);
    $other->document()->create(['content' => [['id' => 'target', 'type' => 'p', 'children' => [['text' => 'Zieltext']]]]]);
    $url = '/d/'.app(ArticlePublicId::class)->encode($other->public_uuid).'#b=target';
    $nodes = [['type' => 'block_embed', 'url' => $url, 'children' => [['text' => '']]]];
    expect(app(PdfBlockRenderer::class)->render($nodes, $article, $user))->toContain('Zieltext');
    $stranger = User::factory()->create();
    expect(app(PdfBlockRenderer::class)->render($nodes, $article, $stranger))->not->toContain('Zieltext')->toContain('nicht verfügbar');
});

test('a database queue worker produces the PDF requested by the user', function () {
    [$workspace, $user, $article] = pdfArticle();
    $response = $this->actingAs($user)->postJson(route('articles.pdf', [$workspace, $article]), [
        'content' => [['type' => 'p', 'children' => [['text' => 'Testinhalt']]]],
        'font_family' => 'serif',
    ])->assertAccepted();
    $id = $response->json('id');
    $this->artisan('queue:work', ['connection' => 'database', '--queue' => 'pdf', '--once' => true, '--timeout' => 120])->assertExitCode(0);
    $url = route('articles.pdf.status', [$workspace, $article, $id]);
    $this->getJson($url)->assertOk()->assertJsonPath('status', 'ready');
    $this->get($url.'?download=1')->assertOk()->assertHeader('Content-Type', 'application/pdf');
    expect(Storage::disk('local')->get('pdf-exports/'.$id.'.pdf'))->toStartWith('%PDF-');
});

test('PDF export respects the block reference display design', function () {
    [$workspace, $user, $article] = pdfArticle();
    $target = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Quelldokument', 'created_by' => $user->id, 'updated_by' => $user->id]);
    $target->document()->create(['content' => [['id' => 'source-block', 'type' => 'p', 'children' => [['text' => 'Verweisinhalt']]]]]);
    $url = '/d/'.$target->public_id.'#b=source-block';
    $node = ['type' => 'block_embed', 'url' => $url, 'children' => [['text' => '']]];
    $renderer = app(PdfBlockRenderer::class);

    $link = $renderer->render([[...$node, 'referenceDesign' => 'link']], $article, $user);
    expect($link)->toContain('Quelldokument', '<a href=')->not->toContain('Verweisinhalt');
    $seamless = $renderer->render([[...$node, 'referenceDesign' => 'seamless']], $article, $user);
    expect($seamless)->toContain('Verweisinhalt')->not->toContain('class="reference"');
    $accordion = $renderer->render([[...$node, 'referenceDesign' => 'accordion']], $article, $user);
    expect($accordion)->toContain('Quelldokument', 'Verweisinhalt', 'class="reference"');
});

test('renders bible references inline only when the text is embedded', function () {
    [, $user, $article] = pdfArticle();
    $verse = ['verse' => 16, 'text' => 'Denn <Gott> liebte die Welt.'];
    $renderer = app(PdfBlockRenderer::class);
    foreach (['none', 'popup', null] as $display) {
        $html = $renderer->render([['type' => 'p', 'children' => [['type' => 'bible_reference', 'display' => $display, 'label' => 'Johannes 3,16', 'verses' => [$verse], 'children' => [['text' => '']]]]]], $article, $user);
        expect($html)->toContain('Johannes 3,16')->not->toContain('liebte die Welt');
    }
    $html = $renderer->render([['type' => 'p', 'children' => [
        ['text' => 'Vorher '],
        ['type' => 'bible_reference', 'display' => 'inline', 'label' => 'Johannes 3,16', 'verses' => [$verse], 'children' => [['text' => '']]],
        ['text' => ' Nachher'],
    ]]], $article, $user);
    expect($html)->toContain('Vorher', 'Johannes 3,16', '&lt;Gott&gt;', 'Nachher')->not->toContain('<Gott>');
});

test('prints embedded bible verses before a right aligned reference with optional line breaks', function () {
    [, $user, $article] = pdfArticle();
    $renderer = app(PdfBlockRenderer::class);
    $reference = ['type' => 'bible_reference', 'display' => 'inline', 'label' => 'Johannes 3,16–17', 'verses' => [
        ['verse' => 16, 'text' => 'Erster Vers'],
        ['verse' => 17, 'text' => 'Zweiter Vers'],
    ], 'children' => [['text' => '']]];

    foreach ([false, true] as $onePerLine) {
        $reference['versePerLine'] = $onePerLine;
        $html = $renderer->render([['type' => 'p', 'children' => [$reference]]], $article, $user);
        expect(strpos($html, 'Erster Vers'))->toBeLessThan(strpos($html, 'Johannes 3,16–17'))
            ->and($html)->toContain('text-align:right');
        if ($onePerLine) {
            expect($html)->toContain('Erster Vers<br><sup>17</sup>');
        } else {
            expect($html)->toContain('Erster Vers <sup>17</sup>')->not->toContain('<br>');
        }
    }
});

test('PDF follows the music arrangement and skips missing and unmarked sections', function () {
    [, $user, $article] = pdfArticle();
    $block = json_decode(file_get_contents(base_path('tests/Fixtures/music-arrangement.json')), true, flags: JSON_THROW_ON_ERROR);
    $html = app(PdfBlockRenderer::class)->render([$block], $article, $user);
    expect($html)->toMatch('/Beta.*Alpha.*Beta/s')->not->toContain('Gamma');
    expect(substr_count($html, 'Beta'))->toBe(2);
});
