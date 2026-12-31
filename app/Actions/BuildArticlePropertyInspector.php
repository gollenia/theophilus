<?php

namespace App\Actions;

use App\Models\Article;
use App\Models\OAuthUser;
use App\Models\User;
use App\Models\Workspace;
use App\Services\Catalogs\CatalogRegistry;
use App\Services\FormulaService;

class BuildArticlePropertyInspector
{
    public function __construct(private FormulaService $formulaService) {}

    /** @return array<string, mixed>|null */
    public function handle(Workspace $workspace, Article $article, User|OAuthUser $user): ?array
    {
        if ($article->collection_id && ! $user->workspaces()->whereKey($workspace->id)->exists()) {
            $share = $article->shares()->where('recipient_user_id', $user->id)->whereNotNull('accepted_at')->first();

            return $share ? app(SharedArticleProperties::class)->handle($article, $article->document->content ?? [], $share->show_properties) : null;
        }
        $inspector = null;
        if ($article->collection_id) {
            $collection = $article->collection()->with(['properties.options', 'properties.formula'])->first();
            if ($collection && $collection->workspace_id === $workspace->id) {
                if ($collection->properties->contains('type', 'person')) {
                    $people = $workspace->members()->orderBy('name')->get(['users.id', 'users.name']);
                    $collection->properties->where('type', 'person')->each(fn ($property) => $property->setAttribute('people', $people));
                }
                if ($collection->properties->whereIn('type', ['last_edited_time', 'word_count', 'reading_time'])->isNotEmpty()) {
                    $article->loadMissing('document');
                }
                $article->load(['propertyValues.options', 'propertyValues.person:id,name', 'outgoingRelations.targetArticle']);
                $catalogs = app(CatalogRegistry::class)->forEntries($workspace, $collection->properties, [$article]);
                $previews = $this->formulaService->populateResults($collection, [$article], includePreviews: true);
                foreach ($collection->properties as $property) {
                    if (isset($previews[$property->id])) {
                        $property->formula->setAttribute('preview', $previews[$property->id]);
                    }
                }
                $inspector = [
                    'collection' => $collection->only(['id', 'name']),
                    'catalogs' => $catalogs,
                    'properties' => $collection->properties->sortBy('position')->values(),
                    'entry' => $article,
                    'canEdit' => $user->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(),
                ];
            }
        }

        return $inspector;
    }
}
