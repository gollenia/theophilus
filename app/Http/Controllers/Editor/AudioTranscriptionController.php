<?php

namespace App\Http\Controllers\Editor;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessAudioTranscription;
use App\Models\Article;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use App\Services\AudioBlockReferences;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class AudioTranscriptionController extends Controller
{
    public function show(Request $request, Workspace $workspace, Article $article, WorkspaceFile $workspaceFile): JsonResponse
    {
        $blockId = $this->authorizeBlock($request, $workspace, $article, $workspaceFile, false);
        $record = DB::table('audio_transcriptions')->where('article_id', $article->id)->where('workspace_file_id', $workspaceFile->id)->where('block_id', $blockId)->first(['status', 'transcript', 'error']);

        return response()->json($record ?? ['status' => 'idle', 'transcript' => null, 'error' => null]);
    }

    public function store(Request $request, Workspace $workspace, Article $article, WorkspaceFile $workspaceFile): JsonResponse
    {
        $blockId = $this->authorizeBlock($request, $workspace, $article, $workspaceFile, true);
        if (blank($request->user()->openai_api_key)) {
            return response()->json(['message' => 'Bitte hinterlege deinen OpenAI-API-Schlüssel in den Einstellungen.'], 503);
        }
        $dispatch = false;
        $id = DB::transaction(function () use ($article, $workspaceFile, $blockId, $request, &$dispatch): int {
            Article::query()->whereKey($article->id)->lockForUpdate()->firstOrFail();
            $document = $article->document()->first();
            abort_unless(app(AudioBlockReferences::class)->contains($document === null ? [] : ($document->content ?? []), $blockId, $workspaceFile->id), 404);
            $row = DB::table('audio_transcriptions')->where('article_id', $article->id)->where('block_id', $blockId)->first();
            if ($row !== null && $row->workspace_file_id === $workspaceFile->id && in_array($row->status, ['queued', 'processing', 'completed'], true)) {
                return (int) $row->id;
            }
            $values = ['requested_by' => $request->user()->id, 'workspace_file_id' => $workspaceFile->id, 'provider' => 'openai', 'status' => 'queued', 'transcript' => null, 'error' => null, 'updated_at' => now()];
            $dispatch = true;
            if ($row !== null) {
                DB::table('audio_transcriptions')->where('id', $row->id)->update($values);

                return (int) $row->id;
            }

            return (int) DB::table('audio_transcriptions')->insertGetId([...$values, 'article_id' => $article->id, 'block_id' => $blockId, 'created_at' => now()]);
        });
        if ($dispatch) {
            try {
                ProcessAudioTranscription::dispatch($id, $workspaceFile->id)->onQueue('transcription');
            } catch (\Throwable $exception) {
                DB::table('audio_transcriptions')->where('id', $id)->update([
                    'status' => 'failed', 'error' => 'Der Auftrag konnte nicht gestartet werden.', 'updated_at' => now(),
                ]);
                report($exception);
            }
        }

        return response()->json(DB::table('audio_transcriptions')->where('id', $id)->first(['status', 'transcript', 'error']));
    }

    private function authorizeBlock(Request $request, Workspace $workspace, Article $article, WorkspaceFile $file, bool $write): string
    {
        abort_unless($article->workspace_id === $workspace->id && $file->workspace_id === $workspace->id, 404);
        Gate::authorize($write ? 'update' : 'view', $article);
        $data = $request->validate(['block_id' => ['required', 'string', 'max:255']]);
        $document = $article->document()->first();
        abort_unless(app(AudioBlockReferences::class)->contains($document === null ? [] : ($document->content ?? []), $data['block_id'], $file->id), 404);

        return $data['block_id'];
    }
}
