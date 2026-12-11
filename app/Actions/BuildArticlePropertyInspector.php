<?php

namespace App\Actions;

use App\Models\Article;
use App\Models\OAuthUser;
use App\Models\User;
use App\Models\Workspace;
use App\Services\FormulaService;
use InvalidArgumentException;

class BuildArticlePropertyInspector
{
    public function __construct(private FormulaService $formulaService) {}

    /** @return array<string, mixed>|null */
    public function handle(Workspace $workspace, Article $article, User|OAuthUser $user): ?array
    {
        $inspector = null;
        if ($article->collection_id && $user->workspaces()->whereKey($workspace->id)->exists()) {
            $collection = $article->collection()->with(['properties.options', 'properties.formula'])->first();
            if ($collection && $collection->workspace_id === $workspace->id) {
                if ($collection->properties->contains('type', 'person')) {
                    $people = $workspace->members()->orderBy('name')->get(['users.id', 'users.name']);
                    $collection->properties->where('type', 'person')->each(fn ($property) => $property->setAttribute('people', $people));
                }
                $article->load(['propertyValues.options', 'propertyValues.person:id,name', 'outgoingRelations.targetArticle']);
                $results = [];
                foreach ($collection->properties->where('type', 'formula') as $property) {
                    try {
                        if (! $property->formula) {
                            throw new InvalidArgumentException;
                        }
                        $results[$property->id] = ['value' => $this->formulaService->evaluate($property->formula->expression, $collection, $article), 'error' => null];
                    } catch (InvalidArgumentException $exception) {
                        $results[$property->id] = ['value' => null, 'error' => true];
                    }
                }
                $article->setAttribute('formula_results', $results);
                $inspector = [
                    'collection' => $collection->only(['id', 'name']),
                    'properties' => $collection->properties->sortBy('position')->values(),
                    'entry' => $article,
                    'canEdit' => $user->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(),
                ];
            }
        }

        return $inspector;
    }
}
