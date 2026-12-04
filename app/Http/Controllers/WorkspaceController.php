<?php

namespace App\Http\Controllers;

use App\Http\Requests\DestroyWorkspaceRequest;
use App\Http\Requests\StoreWorkspaceRequest;
use App\Http\Requests\UpdateWorkspaceRequest;
use App\Jobs\GenerateArticleEmbeddings;
use App\Models\Workspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class WorkspaceController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('workspaces/index', ['workspaces' => $this->workspaces()]);
    }

    public function store(StoreWorkspaceRequest $request): RedirectResponse
    {
        $baseSlug = Str::slug($request->string('name')->toString()) ?: 'workspace';
        $slug = $baseSlug;
        $suffix = 2;

        while (Workspace::query()->where('slug', $slug)->exists()) {
            $slug = "{$baseSlug}-{$suffix}";
            $suffix++;
        }

        $icon = $request->string('icon')->trim()->toString();

        $workspace = Workspace::query()->create([
            'name' => $request->string('name')->toString(),
            'description' => $request->validated('description'),
            'slug' => $slug,
            'icon' => $icon ?: null,
            'icon_type' => $icon ? 'emoji' : null,
        ]);

        $workspace->members()->attach($request->user(), ['role' => 'owner']);

        return redirect()->route('workspaces.show', $workspace);
    }

    public function show(Workspace $workspace): Response|RedirectResponse
    {
        abort_unless(request()->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        $articles = $workspace->navigationTree();

        return Inertia::render('workspaces/show', [
            'workspace' => $this->workspaceSummary($workspace),
            'articles' => $articles,
            'workspaces' => $this->workspaces(),
        ]);
    }

    public function update(UpdateWorkspaceRequest $request, Workspace $workspace): RedirectResponse
    {
        $workspace->update($request->validated());

        return back();
    }

    public function destroy(DestroyWorkspaceRequest $request, Workspace $workspace): RedirectResponse
    {
        $articleIds = $workspace->articles()->withTrashed()->pluck('id');

        DB::transaction(function () use ($workspace): void {
            $workspace->delete();
        });

        $articleIds->each(function (int $articleId): void {
            GenerateArticleEmbeddings::dispatch($articleId)
                ->onConnection('database')
                ->afterCommit();
        });

        return redirect()->route('workspaces.index');
    }

    private function workspaces(): Collection
    {
        return request()->user()->workspaces()
            ->orderBy('name')
            ->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'description'])
            ->map(fn (Workspace $workspace): array => $this->workspaceSummary($workspace));
    }

    /** @return array{id: int, name: string, description: string|null, slug: string, icon: string|null, icon_type: string|null, role: string} */
    private function workspaceSummary(Workspace $workspace): array
    {
        $role = $workspace->pivot?->role
            ?? request()->user()->workspaces()->whereKey($workspace->id)->value('workspace_user.role');

        return [
            'id' => $workspace->id,
            'name' => $workspace->name,
            'description' => $workspace->description,
            'slug' => $workspace->slug,
            'icon' => $workspace->icon,
            'icon_type' => $workspace->icon_type,
            'role' => $role,
        ];
    }
}
