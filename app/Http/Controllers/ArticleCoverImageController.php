<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateArticleCoverImageRequest;
use App\Models\Article;
use App\Models\Workspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class ArticleCoverImageController extends Controller
{
    public function store(UpdateArticleCoverImageRequest $request, Workspace $workspace, Article $article): RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id && $article->collection_id !== null, 404);
        Gate::authorize('update', $article);
        $path = $request->file('image')->store('article-cover-images', 'local');
        if ($path === false) {
            throw new RuntimeException('Das Bild konnte nicht gespeichert werden.');
        }

        $oldPath = $article->cover_image_path;
        try {
            $article->forceFill(['cover_image_path' => $path])->save();
        } catch (Throwable $exception) {
            Storage::disk('local')->delete($path);
            throw $exception;
        }
        if ($oldPath) {
            Storage::disk('local')->delete($oldPath);
        }

        return back();
    }

    public function show(Workspace $workspace, Article $article): StreamedResponse
    {
        abort_unless($article->workspace_id === $workspace->id && $article->collection_id !== null, 404);
        Gate::authorize('view', $article);
        abort_unless($article->cover_image_path && Storage::disk('local')->exists($article->cover_image_path), 404);

        return Storage::disk('local')->response($article->cover_image_path, null, ['Cache-Control' => 'private, no-cache', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function destroy(Workspace $workspace, Article $article): RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id && $article->collection_id !== null, 404);
        Gate::authorize('update', $article);
        $oldPath = $article->cover_image_path;
        $article->forceFill(['cover_image_path' => null])->save();
        if ($oldPath) {
            Storage::disk('local')->delete($oldPath);
        }

        return back();
    }
}
