<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateArticleIconRequest;
use App\Models\Article;
use App\Models\Workspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ArticleIconController extends Controller
{
    public function update(UpdateArticleIconRequest $request, Workspace $workspace, Article $article): RedirectResponse
    {
        Gate::authorize('update', $article);

        $data = $request->validated();

        if ($data['icon_type'] === 'upload') {
            $file = $request->file('icon_file');

            if ($file->getMimeType() === 'image/svg+xml' && preg_match('/<\/?(script|iframe|object|embed|foreignObject)|on[a-z]+\s*=|javascript\s*:/i', $file->get())) {
                return back()->withErrors(['icon_file' => 'Die SVG-Datei enthält nicht erlaubte aktive Inhalte.']);
            }

            if ($article->icon_path) {
                Storage::disk('local')->delete($article->icon_path);
            }

            $article->forceFill([
                'icon_type' => 'upload',
                'icon' => null,
                'icon_path' => $file->store('article-icons', 'local'),
            ])->save();
        } else {
            if ($article->icon_path) {
                Storage::disk('local')->delete($article->icon_path);
            }

            $article->update([
                'icon_type' => $data['icon_type'],
                'icon' => $data['icon'],
                'icon_path' => null,
            ]);
        }

        return back();
    }

    public function show(Workspace $workspace, Article $article): StreamedResponse
    {
        Gate::authorize('view', $article);
        abort_unless($article->icon_type === 'upload' && $article->icon_path && Storage::disk('local')->exists($article->icon_path), 404);

        return Storage::disk('local')->response($article->icon_path);
    }
}
