<?php

namespace App\Http\Controllers;

use App\Models\Idea;
use App\Services\StoredFileResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

class IdeaAudioController extends Controller
{
    public function store(Request $request, Idea $idea): JsonResponse
    {
        $idea->authorizeOwner($request->user());
        $request->validate(['file' => ['required', 'file', 'max:524288', 'extensions:mp3,wav,ogg,webm,m4a,mp4', 'mimetypes:audio/mpeg,audio/wav,audio/x-wav,audio/ogg,application/ogg,audio/webm,video/webm,audio/mp4,audio/x-m4a,video/mp4']]);
        $file = $request->file('file');
        $disk = config('filesystems.content_disk');
        $path = $file->store('idea-audio', $disk);
        abort_if($path === false, 500);
        try {
            $audio = $idea->audios()->create(['path' => $path, 'original_name' => mb_substr($file->getClientOriginalName(), 0, 255), 'size' => $file->getSize(), 'mime_type' => $file->getMimeType()]);
        } catch (Throwable $exception) {
            Storage::disk($disk)->delete($path);
            throw $exception;
        }

        return response()->json($audio, 201);
    }

    public function show(Request $request, Idea $idea, int $audio, StoredFileResponse $response): BinaryFileResponse|RedirectResponse
    {
        $idea->authorizeOwner($request->user());
        $file = $idea->audios()->findOrFail($audio);
        abort_unless(Storage::disk(config('filesystems.content_disk'))->exists($file->path), 404);

        return $response->inline($file->path, $file->mime_type, ['Content-Type' => $file->mime_type, 'Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }
}
