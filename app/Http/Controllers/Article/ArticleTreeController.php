<?php

namespace App\Http\Controllers\Article;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateNavigationTreeRequest;
use App\Models\Article;
use App\Models\Collection;
use App\Models\NavigationNode;
use App\Models\Workspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Collection as SupportCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ArticleTreeController extends Controller
{
    /** Persist the complete navigation hierarchy for a workspace. */
    public function update(UpdateNavigationTreeRequest $request, Workspace $workspace): RedirectResponse
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);

        /** @var array<int, array{id: int, parent_id: int|null, position: int}> $items */
        $items = $request->validated('items');
        $workspaceNodeIds = $workspace->navigationNodes()->pluck('id')->sort()->values();
        $itemIds = collect($items)->pluck('id')->sort()->values();

        if ($workspaceNodeIds->all() !== $itemIds->all()) {
            throw ValidationException::withMessages(['items' => 'Der Navigationsbaum enthält ungültige Einträge.']);
        }

        $nodes = $workspace->navigationNodes()->get()->keyBy('id');
        $this->ensureValidHierarchy(collect($items), $nodes);

        DB::transaction(function () use ($items, $nodes): void {
            foreach ($items as $item) {
                /** @var NavigationNode $node */
                $node = $nodes->get($item['id']);
                $parent = $item['parent_id'] === null ? null : $nodes->get($item['parent_id']);

                if ($parent?->navigable_type === Collection::class) {
                    abort_unless($node->navigable_type === Article::class, 422);
                    Article::query()->whereKey($node->navigable_id)->update(['collection_id' => $parent->navigable_id]);
                    $node->delete();

                    continue;
                }

                $node->update([
                    'parent_id' => $item['parent_id'],
                    'position' => $item['position'],
                ]);
            }
        });

        return back();
    }

    /**
     * @param  SupportCollection<int, array{id: int, parent_id: int|null, position: int}>  $items
     * @param  SupportCollection<int, NavigationNode>  $nodes
     */
    private function ensureValidHierarchy(SupportCollection $items, SupportCollection $nodes): void
    {
        $parents = $items->mapWithKeys(fn (array $item): array => [$item['id'] => $item['parent_id']]);

        foreach ($parents as $articleId => $parentId) {
            $visited = [];
            $currentParentId = $parentId;

            while ($currentParentId !== null) {
                if (! $parents->has($currentParentId) || isset($visited[$currentParentId]) || $currentParentId === $articleId) {
                    throw ValidationException::withMessages(['items' => 'Der Navigationsbaum darf keine ungültigen Verknüpfungen enthalten.']);
                }

                $visited[$currentParentId] = true;
                $currentParentId = $parents->get($currentParentId);
            }
        }

        foreach ($items as $item) {
            if ($item['parent_id'] === null) {
                continue;
            }

            /** @var NavigationNode $node */
            $node = $nodes->get($item['id']);
            /** @var NavigationNode $parent */
            $parent = $nodes->get($item['parent_id']);

            if ($parent->navigable_type === Collection::class && $node->navigable_type !== Article::class) {
                throw ValidationException::withMessages(['items' => 'Collections können keine Navigationskinder enthalten.']);
            }

            if ($parent->navigable_type === Collection::class && $items->contains('parent_id', $item['id'])) {
                throw ValidationException::withMessages(['items' => 'Dokumente mit Unterseiten können nicht in eine Collection verschoben werden.']);
            }
        }
    }
}
