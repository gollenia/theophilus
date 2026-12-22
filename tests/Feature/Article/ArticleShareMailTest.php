<?php

use App\Jobs\PrepareSharedArticlePdf;
use App\Jobs\SendSharedArticleMail;
use App\Mail\SharedArticleMail;
use App\Models\Article;
use App\Models\ArticlePublicShare;
use App\Models\User;
use App\Models\Workspace;
use App\Services\PdfDocumentRenderer;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

function shareMailFixture(): array
{
    $workspace = Workspace::factory()->create(['name' => 'Test', 'slug' => 'share-mail']);
    $user = User::factory()->create(['name' => 'Anna']);
    $workspace->members()->attach($user, ['role' => 'owner']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'title' => 'Mein Dokument', 'created_by' => $user->id, 'updated_by' => $user->id]);
    $article->document()->create(['content' => [['type' => 'p', 'children' => [['text' => 'Gespeicherter Inhalt']]]]]);

    return [$workspace, $user, $article];
}

beforeEach(function () {
    config(['mail.default' => 'smtp']);
    Queue::fake();
    Storage::fake('local');
});

test('only workspace editors may queue an email and the recipient and format must be valid', function () {
    [$workspace, $user, $article] = shareMailFixture();
    $url = route('articles.share-mail.store', [$workspace, $article]);
    $viewer = User::factory()->create();
    $workspace->members()->attach($viewer, ['role' => 'viewer']);
    $this->postJson($url, ['recipient' => 'someone@example.com', 'format' => 'pdf'])->assertUnauthorized();
    $this->actingAs($viewer)->postJson($url, ['recipient' => 'someone@example.com', 'format' => 'pdf'])->assertForbidden();
    $this->actingAs($user)->postJson($url, ['recipient' => 'invalid', 'format' => 'other'])->assertUnprocessable()->assertJsonValidationErrors(['recipient', 'format']);
    Queue::assertNotPushed(PrepareSharedArticlePdf::class);
    Queue::assertNotPushed(SendSharedArticleMail::class);
});

test('a link email requires an active share and queues its identity without exposing the token in the job', function () {
    [$workspace, $user, $article] = shareMailFixture();
    $url = route('articles.share-mail.store', [$workspace, $article]);
    $this->actingAs($user)->postJson($url, ['recipient' => 'someone@example.com', 'format' => 'link'])->assertUnprocessable()->assertJsonValidationErrors('format');
    $token = Str::random(48);
    $share = ArticlePublicShare::query()->create(['article_id' => $article->id, 'token' => $token, 'token_hash' => hash('sha256', $token)]);
    $this->postJson($url, ['recipient' => 'someone@example.com', 'format' => 'link'])->assertAccepted();
    Queue::assertPushedOn('default', SendSharedArticleMail::class, fn ($job) => $job->articleId === $article->id && $job->shareId === $share->id && $job->recipient === 'someone@example.com' && ! str_contains(serialize($job), $token));
});

test('mail sending is unavailable when no delivery service is configured', function () {
    [$workspace, $user, $article] = shareMailFixture();
    config(['mail.default' => 'log']);
    $this->actingAs($user)->postJson(route('articles.share-mail.store', [$workspace, $article]), ['recipient' => 'someone@example.com', 'format' => 'pdf'])
        ->assertUnprocessable()->assertJsonValidationErrors('mail');
    Queue::assertNotPushed(PrepareSharedArticlePdf::class);
});

test('a revoked link is not sent even if its mail was already queued', function () {
    [$workspace, $user, $article] = shareMailFixture();
    $token = Str::random(48);
    $share = ArticlePublicShare::query()->create(['article_id' => $article->id, 'token' => $token, 'token_hash' => hash('sha256', $token)]);
    $job = new SendSharedArticleMail($article->id, $user->id, 'someone@example.com', $share->id);
    $share->delete();
    Mail::fake();
    $job->handle();
    Mail::assertNothingSent();
});

test('PDF sharing uses the PDF worker and queues a mail with the generated saved document', function () {
    [$workspace, $user, $article] = shareMailFixture();
    $this->actingAs($user)->postJson(route('articles.share-mail.store', [$workspace, $article]), ['recipient' => 'someone@example.com', 'format' => 'pdf'])->assertAccepted();
    Queue::assertPushedOn('pdf', PrepareSharedArticlePdf::class);
    (new PrepareSharedArticlePdf($article->id, $user->id, 'someone@example.com'))->handle(app(PdfDocumentRenderer::class));
    $job = Queue::pushed(SendSharedArticleMail::class)->first();
    expect($job)->not->toBeNull()->and(Storage::disk('local')->get($job->pdfPath))->toStartWith('%PDF-');
    Mail::fake();
    $job->handle();
    Mail::assertSent(SharedArticleMail::class, fn ($mail) => $mail->hasTo('someone@example.com') && $mail->pdfPath === $job->pdfPath && $mail->token === null);
    Storage::disk('local')->assertMissing($job->pdfPath);
});

test('mail uses the existing template and escapes the document title and sender', function (string $language, string $protected, string $footer) {
    $mail = new SharedArticleMail('<script>Titel</script>', '<script>Anna</script>', Str::random(48), true, null);
    $html = $mail->locale($language)->render();
    expect($html)->toContain('&lt;script&gt;Titel&lt;/script&gt;', '&lt;script&gt;Anna&lt;/script&gt;', $protected, $footer, '<html lang="'.$language.'">')->not->toContain('<script>');
})->with([
    ['de', 'passwortgeschützt', 'Diese Nachricht wurde von Theophilus versendet.'],
    ['en', 'password protected', 'This message was sent by Theophilus.'],
]);

test('link mail includes the active link and indicates when a password is required', function () {
    [$workspace, $user, $article] = shareMailFixture();
    $token = Str::random(48);
    $share = ArticlePublicShare::query()->create(['article_id' => $article->id, 'token' => $token, 'token_hash' => hash('sha256', $token), 'password_hash' => 'hashed-password']);
    Mail::fake();
    (new SendSharedArticleMail($article->id, $user->id, 'someone@example.com', $share->id))->handle();
    Mail::assertSent(SharedArticleMail::class, fn ($mail) => $mail->hasTo('someone@example.com') && $mail->token === $token && $mail->passwordProtected && $mail->pdfPath === null);
});

test('a PDF is not sent after the sender loses access and its temporary file is removed', function () {
    [$workspace, $user, $article] = shareMailFixture();
    Storage::disk('local')->put('pdf-exports/mail-test.pdf', '%PDF-test');
    $job = new SendSharedArticleMail($article->id, $user->id, 'someone@example.com', null, 'pdf-exports/mail-test.pdf');
    $workspace->members()->detach($user);
    Mail::fake();
    $job->handle();
    Mail::assertNothingSent();
    Storage::disk('local')->assertMissing('pdf-exports/mail-test.pdf');
});
