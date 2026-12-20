<?php

namespace App\Http\Controllers\Editor;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\Workspace;
use App\Services\TranscriptBlocks;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Throwable;

class TranscriptBlocksController extends Controller
{
    public function store(Request $request, Workspace $workspace, Article $article, TranscriptBlocks $processor): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('update', $article);
        $data = $request->validate([
            'text' => ['required', 'string', 'max:12000'],
            'mode' => ['required', Rule::in(['smooth', 'summary', 'minutes'])],
        ]);
        $key = $request->user()->openai_api_key;
        if (blank($key)) {
            return response()->json(['message' => 'Bitte hinterlege deinen OpenAI-API-Schlüssel in den Einstellungen.'], 422);
        }
        try {
            $blocks = $processor->transform($key, $data['text'], $data['mode']);
        } catch (Throwable) {
            return response()->json(['message' => 'Das Transkript konnte nicht verarbeitet werden. Bitte prüfe deinen API-Schlüssel und versuche es erneut.'], 502);
        }

        return response()->json(['blocks' => $blocks]);
    }
}
