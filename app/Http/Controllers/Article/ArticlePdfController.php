<?php

namespace App\Http\Controllers\Article;

use App\Http\Controllers\Controller;
use App\Jobs\GenerateArticlePdf;
use App\Models\Article;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ArticlePdfController extends Controller
{
    public function store(Request $request, Workspace $workspace, Article $article): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);
        $data = $request->validate(['content' => ['present', 'array'], 'font_family' => ['required', 'in:normal,serif,mono']]);
        if (strlen(json_encode($data['content'], JSON_THROW_ON_ERROR)) > 10 * 1024 * 1024) {
            throw ValidationException::withMessages(['content' => 'Das Dokument ist für den PDF-Export zu groß.']);
        }
        $id = (string) Str::uuid();
        Cache::put('pdf-export:'.$id, ['status' => 'pending', 'user_id' => $request->user()->id, 'article_id' => $article->id, 'content' => $data['content'], 'font_family' => $data['font_family']], now()->addHour());
        GenerateArticlePdf::dispatch($id, $article->id, $request->user()->id)->onConnection('database')->onQueue('pdf');

        return response()->json(['id' => $id], 202);
    }

    public function show(Request $request, Workspace $workspace, Article $article, string $export): JsonResponse|BinaryFileResponse
    {
        abort_unless($article->workspace_id === $workspace->id && Str::isUuid($export), 404);
        Gate::authorize('view', $article);
        $state = Cache::get('pdf-export:'.$export);
        abort_unless(is_array($state) && ($state['user_id'] ?? null) === $request->user()->id && ($state['article_id'] ?? null) === $article->id, 404);
        if (! $request->boolean('download')) {
            return response()->json(['status' => $state['status']])->header('Cache-Control', 'private, no-store');
        }
        $path = 'pdf-exports/'.$export.'.pdf';
        abort_unless($state['status'] === 'ready' && Storage::disk('local')->exists($path), 404);
        $name = Str::limit(Str::slug($article->title) ?: 'dokument', 100, '');
        Cache::forget('pdf-export:'.$export);

        return response()->download(Storage::disk('local')->path($path), $name.'.pdf', ['Content-Type' => 'application/pdf', 'Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff'])->deleteFileAfterSend();
    }
}
