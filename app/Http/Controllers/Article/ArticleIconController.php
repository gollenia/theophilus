<?php

namespace App\Http\Controllers\Article;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateResourceIconRequest;
use App\Models\Article;
use App\Models\Workspace;
use App\Services\IconResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class ArticleIconController extends Controller
{
    public function update(UpdateResourceIconRequest $request, Workspace $workspace, Article $article): RedirectResponse
    {
        Gate::authorize('update', $article);

        $data = $request->validated();
        $oldPath = $article->icon_path;

        if ($data['icon_type'] === 'upload') {
            $file = $request->file('icon_file');

            if ($file->getMimeType() === 'image/svg+xml') {
                $contents = $file->get();
                if ($contents === false) {
                    return back()->withErrors(['icon_file' => 'Die SVG-Datei konnte nicht gelesen werden.']);
                }
                if (preg_match('/<\/?(script|iframe|object|embed|foreignObject)|on[a-z]+\s*=|javascript\s*:/i', $contents)) {
                    return back()->withErrors(['icon_file' => 'Die SVG-Datei enthält nicht erlaubte aktive Inhalte.']);
                }
            }

            $path = $file->store('article-icons', config('filesystems.content_disk'));
            throw_unless(is_string($path), RuntimeException::class, 'Das Icon konnte nicht gespeichert werden.');
            try {
                $saved = $article->forceFill([
                    'icon_type' => 'upload',
                    'icon_color' => null,
                    'icon' => null,
                    'icon_path' => $path,
                ])->save();
                throw_unless($saved, RuntimeException::class, 'Das Icon konnte nicht aktualisiert werden.');
            } catch (Throwable $exception) {
                Storage::disk(config('filesystems.content_disk'))->delete($path);
                throw $exception;
            }
        } else {
            $saved = $article->forceFill([
                'icon_type' => $data['icon_type'],
                'icon_color' => $data['icon_color'] ?? null,
                'icon' => $data['icon'],
                'icon_path' => null,
            ])->save();
            throw_unless($saved, RuntimeException::class, 'Das Icon konnte nicht aktualisiert werden.');
        }

        if ($oldPath) {
            Storage::disk(config('filesystems.content_disk'))->delete($oldPath);
        }

        return back();
    }

    public function show(Workspace $workspace, Article $article, IconResponse $iconResponse): Response|StreamedResponse
    {
        Gate::authorize('view', $article);
        abort_unless($article->icon_type === 'upload' && $article->icon_path && Storage::disk(config('filesystems.content_disk'))->exists($article->icon_path), 404);

        return $iconResponse->show($article->icon_path);
    }
}
