<?php

namespace App\Http\Controllers\Editor;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\Workspace;
use App\Services\SmoothText;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Throwable;

class SmoothTextController extends Controller
{
    public function store(Request $request, Workspace $workspace, Article $article, SmoothText $smoother): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('update', $article);
        $data = $request->validate([
            'blocks' => ['required', 'array', 'min:1', 'max:40'],
            'blocks.*' => ['required', 'array:id,text'],
            'blocks.*.id' => ['required', 'integer', 'distinct', 'min:0'],
            'blocks.*.text' => ['required', 'string', 'max:10000'],
        ]);
        abort_if(array_sum(array_map(fn (array $block): int => mb_strlen($block['text']), $data['blocks'])) > 60000, 422, 'Die Textmenge ist zu groß.');
        $key = $request->user()->openai_api_key;
        if (blank($key)) {
            return response()->json(['message' => 'Bitte hinterlege deinen OpenAI-API-Schlüssel in den Einstellungen.'], 422);
        }
        try {
            $blocks = $smoother->smooth($key, $data['blocks']);
        } catch (Throwable) {
            return response()->json(['message' => 'Der Text konnte nicht geglättet werden. Bitte prüfe deinen API-Schlüssel und versuche es erneut.'], 502);
        }

        return response()->json(['blocks' => $blocks]);
    }
}
