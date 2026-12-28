<?php

namespace App\Http\Controllers\Article;

use App\Actions\SharedArticleProperties;
use App\Http\Controllers\Controller;
use App\Models\ArticlePublicShare;
use App\Models\MediaAsset;
use App\Models\WorkspaceFile;
use App\Services\IconResponse;
use App\Services\StoredFileResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SharedPageController extends Controller
{
    private function share(string $token): ArticlePublicShare
    {
        return ArticlePublicShare::query()->where('token_hash', hash('sha256', $token))->whereHas('article', fn ($query) => $query->where('is_template', false))->with('article')->firstOrFail();
    }

    private function unlocked(Request $request, ArticlePublicShare $share): bool
    {
        return $share->password_hash === null || hash_equals($share->password_hash, (string) $request->session()->get('public_share.'.$share->id, ''));
    }

    public function show(Request $request, string $token): Response
    {
        $share = $this->share($token);
        if (! $this->unlocked($request, $share)) {
            return Inertia::render('shared-pages/unlock', ['token' => $token]);
        }
        $article = $share->article;
        $document = $article->document()->first();
        $blockIds = collect($document->content ?? [])->filter(fn ($block) => is_array($block) && is_string($block['id'] ?? null))->pluck('id');

        return Inertia::render('shared-pages/show', [
            'token' => $token,
            'article' => ['title' => $article->title, 'icon' => $article->icon, 'icon_type' => $article->icon_type, 'icon_color' => $article->icon_color, 'cover_media_id' => $article->cover_media_id, 'cover_focus_x' => $article->cover_focus_x, 'cover_focus_y' => $article->cover_focus_y],
            'content' => $document->content ?? [],
            'sharedProperties' => app(SharedArticleProperties::class)->handle($article, $document->content ?? [], $share->show_properties),
            'annotations' => $article->comments()->whereNotNull('annotation_color')->whereIn('block_id', $blockIds)->orderBy('id')->get(['id', 'block_id', 'body', 'annotation_color']),
            'fontFamily' => $document->font_family ?? 'normal',
        ]);
    }

    public function unlock(Request $request, string $token): RedirectResponse
    {
        $share = $this->share($token);
        $data = $request->validate(['password' => ['required', 'string', 'max:255']]);
        if ($share->password_hash !== null && ! Hash::check(hash('sha256', $data['password']), $share->password_hash)) {
            throw ValidationException::withMessages(['password' => __('library.password')]);
        }
        if ($share->password_hash !== null) {
            $request->session()->put('public_share.'.$share->id, $share->password_hash);
        }

        return redirect()->route('shared-pages.show', $token);
    }

    /** @param array<array-key, mixed> $nodes */
    private function containsAsset(array $nodes, int $id): bool
    {
        foreach ($nodes as $node) {
            if (! is_array($node)) {
                continue;
            }
            if (($node['type'] ?? null) === 'img' && (int) ($node['asset_id'] ?? 0) === $id) {
                return true;
            }
            if (is_array($node['children'] ?? null) && $this->containsAsset($node['children'], $id)) {
                return true;
            }
        }

        return false;
    }

    public function image(Request $request, string $token, MediaAsset $mediaAsset): StreamedResponse
    {
        $share = $this->share($token);
        abort_unless($this->unlocked($request, $share), 403);
        $document = $share->article->document()->first();
        abort_unless($mediaAsset->workspace_id === $share->article->workspace_id && ($mediaAsset->id === $share->article->cover_media_id || $this->containsAsset($document->content ?? [], $mediaAsset->id)), 404);
        abort_unless(Storage::disk(config('filesystems.content_disk'))->exists($mediaAsset->path), 404);

        return Storage::disk(config('filesystems.content_disk'))->response($mediaAsset->path, null, ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff', 'Content-Security-Policy' => "sandbox; default-src 'none'; style-src 'unsafe-inline'"]);
    }

    public function icon(Request $request, string $token, IconResponse $iconResponse): HttpResponse|StreamedResponse
    {
        $share = $this->share($token);
        abort_unless($this->unlocked($request, $share), 403);
        $article = $share->article;
        abort_unless($article->icon_type === 'upload' && $article->icon_path && Storage::disk(config('filesystems.content_disk'))->exists($article->icon_path), 404);

        $response = $iconResponse->show($article->icon_path);
        $response->headers->set('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'");

        return $response;
    }

    /** @param array<array-key, mixed> $nodes */
    private function containsFile(array $nodes, int $id): bool
    {
        foreach ($nodes as $node) {
            if (! is_array($node)) {
                continue;
            }
            if (in_array($node['type'] ?? null, ['file', 'audio'], true) && (int) ($node['file_id'] ?? 0) === $id) {
                return true;
            }
            if (is_array($node['children'] ?? null) && $this->containsFile($node['children'], $id)) {
                return true;
            }
        }

        return false;
    }

    public function file(Request $request, string $token, WorkspaceFile $workspaceFile, StoredFileResponse $fileResponse): BinaryFileResponse|StreamedResponse|RedirectResponse
    {
        $share = $this->share($token);
        abort_unless($this->unlocked($request, $share), 403);
        $document = $share->article->document()->first();
        abort_unless($workspaceFile->workspace_id === $share->article->workspace_id && $this->containsFile($document->content ?? [], $workspaceFile->id), 404);
        abort_unless(Storage::disk(config('filesystems.content_disk'))->exists($workspaceFile->path), 404);
        $headers = ['Content-Type' => $workspaceFile->mime_type, 'X-Content-Type-Options' => 'nosniff'];
        if ($request->boolean('audio') && str_starts_with($workspaceFile->mime_type, 'audio/')) {
            return $fileResponse->inline($workspaceFile->path, $workspaceFile->mime_type, $headers);
        }

        return $fileResponse->download($workspaceFile->path, $workspaceFile->original_name, $workspaceFile->mime_type, $headers);
    }
}
