<?php

namespace App\Http\Controllers\Article;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\Workspace;
use App\Services\CopyTemplateDocument;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class TemplateController extends Controller
{
    public function index(Request $request, Workspace $workspace): Response
    {
        $memberships = $request->user()->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color']);
        abort_unless($memberships->contains('id', $workspace->id), 403);
        $summaries = $memberships->map(fn (Workspace $item): array => [
            'id' => $item->id, 'name' => $item->name, 'description' => $item->description, 'slug' => $item->slug,
            'icon' => $item->icon, 'icon_type' => $item->icon_type, 'color' => $item->color, 'role' => $item->getRelationValue('pivot')->role,
        ]);

        return Inertia::render('templates/index', [
            'workspace' => $summaries->firstWhere('id', $workspace->id),
            'workspaces' => $summaries,
            'articles' => $workspace->navigationTree(),
            'templates' => $workspace->articles()->where('is_template', true)->orderBy('title')->get(['id', 'title', 'icon', 'icon_type', 'icon_color', 'template_parent_id', 'template_collection_id']),
        ]);
    }

    public function bindCollection(Request $request, Workspace $workspace, Article $article): RedirectResponse
    {
        abort_unless($article->workspace_id === $workspace->id && $article->is_template, 404);
        Gate::authorize('update', $article);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate([
            'collection_id' => ['present', 'nullable', 'integer'],
            'previous_id' => ['present', 'nullable', 'integer'],
        ]);
        DB::transaction(function () use ($workspace, $article, $data) {
            $template = $workspace->articles()->whereKey($article->id)->where('is_template', true)->lockForUpdate()->firstOrFail();
            if ($template->template_collection_id !== ($data['previous_id'] === null ? null : (int) $data['previous_id'])) {
                throw ValidationException::withMessages(['collection_id' => __('collections.template_changed')]);
            }
            $id = $data['collection_id'];
            if ($id !== null) {
                if (! $workspace->collections()->whereKey($id)->whereNull('archived_at')->exists()) {
                    throw ValidationException::withMessages(['collection_id' => __('collections.template_mismatch')]);
                }
                if ($workspace->collections()->where('default_template_id', $template->id)->where('id', '<>', $id)->exists()) {
                    throw ValidationException::withMessages(['collection_id' => __('collections.template_in_use')]);
                }
            }
            $template->template_collection_id = $id;
            $template->save();
        });

        return back();
    }

    public function content(Request $request, Workspace $workspace, Article $article, Article $template, CopyTemplateDocument $copier): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id, 404);
        Gate::authorize('update', $article);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        abort_unless($template->workspace_id === $workspace->id && $template->is_template, 404);

        abort_if($template->template_collection_id !== null && $template->template_collection_id !== $article->collection_id, 404);
        $document = $template->document()->first();

        $content = $document === null ? [] : ($document->content ?? []);

        return response()->json(['content' => $copier->freshIds($content)]);
    }

    public function store(Request $request, Workspace $workspace, CopyTemplateDocument $copier): RedirectResponse
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate(['source_id' => ['nullable', 'integer'], 'parent_id' => ['nullable', 'integer']]);
        $parent = isset($data['parent_id']) ? $workspace->articles()->where('is_template', true)->whereKey($data['parent_id'])->firstOrFail() : null;
        $source = isset($data['source_id']) ? $workspace->articles()->where('is_template', false)->whereKey($data['source_id'])->firstOrFail() : null;
        if ($source) {
            Gate::authorize('view', $source);
        }
        $template = DB::transaction(function () use ($workspace, $request, $source, $copier, $parent): Article {
            // @phpstan-ignore nullsafe.neverNull (Keep explicit nullsafe access alongside the fallback.)
            $template = new Article(['title' => $source?->title ?? 'Neue Vorlage']);
            $template->is_template = true;
            $template->template_collection_id = $source?->collection_id;
            $template->template_parent_id = $parent?->id;
            $template->created_by = $request->user()->id;
            $template->updated_by = $request->user()->id;
            $workspace->articles()->save($template);
            if ($source) {
                $copier->copy($source, $template);
            } else {
                $template->document()->create(['content' => []]);
            }

            return $template;
        });

        return redirect()->route('articles.show', [$workspace, $template]);
    }
}
