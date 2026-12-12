<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Models\Workspace;
use App\Services\GotenbergPdf;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ArticlePdfController extends Controller
{
    public function store(Request $request, Workspace $workspace, Article $article, GotenbergPdf $pdf): Response
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);
        $data = $request->validate(['html' => ['required', 'string']]);
        if (strlen($data['html']) > 20 * 1024 * 1024) {
            throw ValidationException::withMessages(['html' => 'Das Dokument ist für den PDF-Export zu groß.']);
        }
        $bytes = $pdf->render($data['html']);
        $name = Str::limit(Str::slug($article->title) ?: 'dokument', 100, '');

        return response($bytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$name.'.pdf"',
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
