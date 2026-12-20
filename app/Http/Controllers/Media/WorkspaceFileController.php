<?php

namespace App\Http\Controllers\Media;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\FileFolder;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use App\Services\StoredFileResponse;
use App\Services\WorkspaceFileUsage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class WorkspaceFileController extends Controller
{
    private const EXTENSIONS = 'pdf,doc,docx,xls,xlsx,ppt,pptx,odt,ods,odp,rtf,txt,md,csv,tsv,json,xml,gpx,kml,zip,7z,rar,tar,gz,epub,mp3,wav,ogg,webm,m4a,mp4,mov';

    public function index(Request $request, Workspace $workspace, WorkspaceFileUsage $usage): Response
    {
        $memberships = $request->user()->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color']);
        abort_unless($memberships->contains('id', $workspace->id), 403);
        $summaries = $memberships->map(fn (Workspace $item): array => [
            'id' => $item->id, 'name' => $item->name, 'slug' => $item->slug, 'description' => $item->description,
            'icon' => $item->icon, 'icon_type' => $item->icon_type, 'color' => $item->color, 'role' => $item->getRelationValue('pivot')->role,
        ]);

        $articles = Article::withTrashed()->where('workspace_id', $workspace->id)->with('document')->get();
        $usages = [];
        foreach ($articles as $article) {
            $document = $article->getRelationValue('document');
            foreach ($usage->ids($document === null ? [] : ($document->content ?? [])) as $fileId) {
                $usages[$fileId][] = ['id' => $article->id, 'title' => $article->title, 'deleted' => $article->trashed()];
            }
        }

        return Inertia::render('files/index', [
            'workspace' => $summaries->firstWhere('id', $workspace->id),
            'workspaces' => $summaries,
            'articles' => $workspace->navigationTree(),
            'files' => WorkspaceFile::query()->where('workspace_id', $workspace->id)->latest()->get(['id', 'workspace_id', 'original_name', 'folder_id', 'mime_type', 'size', 'created_at'])->map(fn (WorkspaceFile $file): array => [
                'id' => $file->id, 'original_name' => $file->original_name, 'folder_id' => $file->folder_id, 'mime_type' => $file->mime_type,
                'size' => $file->size, 'created_at' => $file->created_at, 'usages' => $usages[$file->id] ?? [],
            ]),
            'folders' => FileFolder::query()->where('workspace_id', $workspace->id)->orderBy('name')->get(['id', 'name', 'parent_id']),
            'acceptedExtensions' => explode(',', self::EXTENSIONS),
        ]);
    }

    public function options(Request $request, Workspace $workspace): JsonResponse
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists(), 403);

        $folders = FileFolder::query()->where('workspace_id', $workspace->id)->orderBy('name')->get(['id', 'name', 'parent_id']);
        if ($request->boolean('folders_only')) {
            return response()->json(['folders' => $folders]);
        }

        return response()->json([
            'folders' => $folders,
            'files' => WorkspaceFile::query()->where('workspace_id', $workspace->id)->latest()->get(['id', 'original_name', 'folder_id', 'size']),
            'acceptedExtensions' => explode(',', self::EXTENSIONS),
        ]);
    }

    public function store(Request $request, Workspace $workspace): RedirectResponse|JsonResponse
    {
        $this->authorizeEditor($request, $workspace);
        $upload = $request->file('file');
        $legacyOffice = $upload instanceof UploadedFile
            && $upload->isValid()
            && $upload->getMimeType() === 'application/x-ole-storage'
            && in_array(strtolower($upload->getClientOriginalExtension()), ['doc', 'xls', 'ppt'], true);
        $audioUpload = $upload instanceof UploadedFile
            && in_array(strtolower($upload->getClientOriginalExtension()), ['mp3', 'wav', 'ogg', 'webm', 'm4a', 'mp4'], true);
        $data = $request->validate([
            'file' => ['required', 'file', $audioUpload ? 'max:524288' : 'max:51200', 'extensions:'.self::EXTENSIONS, Rule::when(! $legacyOffice, ['mimes:'.self::EXTENSIONS])],
            'folder_id' => ['nullable', 'integer'],
        ]);
        $file = $data['file'];
        $path = null;
        $stored = null;
        try {
            DB::transaction(function () use ($request, $workspace, $data, $file, &$path, &$stored): void {
                Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
                if (($data['folder_id'] ?? null) !== null) {
                    FileFolder::query()->where('workspace_id', $workspace->id)->findOrFail($data['folder_id']);
                }
                $path = $file->store('workspace-files', config('filesystems.content_disk'));
                if ($path === false) {
                    throw new RuntimeException('Die Datei konnte nicht gespeichert werden.');
                }
                $stored = WorkspaceFile::query()->create([
                    'workspace_id' => $workspace->id, 'folder_id' => $data['folder_id'] ?? null,
                    'uploaded_by' => $request->user()->id, 'path' => $path,
                    'original_name' => mb_substr($file->getClientOriginalName(), 0, 255),
                    'mime_type' => $file->getMimeType() ?? 'application/octet-stream', 'size' => $file->getSize(),
                ]);
            });
        } catch (\Throwable $exception) {
            if (is_string($path)) {
                Storage::disk(config('filesystems.content_disk'))->delete($path);
            }
            throw $exception;
        }

        return $request->expectsJson()
            ? response()->json($stored->only(['id', 'original_name', 'folder_id', 'size']), 201)
            : back();
    }

    public function move(Request $request, Workspace $workspace, WorkspaceFile $workspaceFile): RedirectResponse
    {
        abort_unless($workspaceFile->workspace_id === $workspace->id, 404);
        $this->authorizeEditor($request, $workspace);
        $data = $request->validate(['folder_id' => ['present', 'nullable', 'integer']]);
        DB::transaction(function () use ($workspace, $workspaceFile, $data): void {
            Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            if ($data['folder_id'] !== null) {
                FileFolder::query()->where('workspace_id', $workspace->id)->findOrFail($data['folder_id']);
            }
            $workspaceFile->update(['folder_id' => $data['folder_id']]);
        });

        return back();
    }

    public function download(Request $request, Workspace $workspace, WorkspaceFile $workspaceFile, StoredFileResponse $fileResponse): StreamedResponse|RedirectResponse
    {
        abort_unless($workspaceFile->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        abort_unless(Storage::disk(config('filesystems.content_disk'))->exists($workspaceFile->path), 404);

        return $fileResponse->download($workspaceFile->path, $workspaceFile->original_name, $workspaceFile->mime_type, ['Cache-Control' => 'private, no-cache', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function downloadForArticle(Request $request, Workspace $workspace, Article $article, WorkspaceFile $workspaceFile, WorkspaceFileUsage $usage, StoredFileResponse $fileResponse): StreamedResponse|RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id && $workspaceFile->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);
        $document = $article->document()->first();
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists()
            || in_array($workspaceFile->id, $usage->ids($document === null ? [] : ($document->content ?? [])), true), 404);
        abort_unless(Storage::disk(config('filesystems.content_disk'))->exists($workspaceFile->path), 404);

        return $fileResponse->download($workspaceFile->path, $workspaceFile->original_name, $workspaceFile->mime_type, ['Cache-Control' => 'private, no-cache', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function audioForArticle(Request $request, Workspace $workspace, Article $article, WorkspaceFile $workspaceFile, WorkspaceFileUsage $usage, StoredFileResponse $fileResponse): BinaryFileResponse|RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id && $workspaceFile->workspace_id === $workspace->id, 404);
        Gate::authorize('view', $article);
        $document = $article->document()->first();
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists()
            || in_array($workspaceFile->id, $usage->ids($document === null ? [] : ($document->content ?? [])), true), 404);
        abort_unless(in_array(strtolower(pathinfo($workspaceFile->original_name, PATHINFO_EXTENSION)), ['mp3', 'wav', 'ogg', 'webm', 'm4a', 'mp4'], true), 404);
        abort_unless(Storage::disk(config('filesystems.content_disk'))->exists($workspaceFile->path), 404);

        return $fileResponse->inline($workspaceFile->path, $workspaceFile->mime_type, [
            'Content-Type' => $workspaceFile->mime_type,
            'Cache-Control' => 'private, no-cache',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function destroy(Request $request, Workspace $workspace, WorkspaceFile $workspaceFile, WorkspaceFileUsage $usage): RedirectResponse
    {
        abort_unless($workspaceFile->workspace_id === $workspace->id, 404);
        $this->authorizeEditor($request, $workspace);
        DB::transaction(function () use ($workspace, $workspaceFile, $usage): void {
            Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            $file = WorkspaceFile::query()->whereKey($workspaceFile->id)->lockForUpdate()->firstOrFail();
            if ($usage->articles($file)->isNotEmpty()) {
                throw ValidationException::withMessages(['file' => 'Diese Datei wird noch in Dokumenten verwendet.']);
            }
            $path = $file->path;
            $file->delete();
            DB::afterCommit(fn () => Storage::disk(config('filesystems.content_disk'))->delete($path));
        });

        return back();
    }

    private function authorizeEditor(Request $request, Workspace $workspace): void
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
    }
}
