<?php

namespace App\Services;

use App\Models\Article;
use App\Models\Collection;
use App\Models\NavigationNode;
use App\Models\PropertyValue;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class DuplicateTreeItem
{
    private const COLLECTION_RELATIONS = ['properties.options', 'properties.formula', 'properties.dependencies', 'properties.rollup', 'views.columns', 'articles.document', 'articles.propertyValues.options', 'articles.outgoingRelations', 'articles.outgoingLinks'];

    /** @var list<string> */
    private array $copiedFiles = [];

    public function __construct(private FormulaService $formulas) {}

    public function collection(Collection $source, User $user): Collection
    {
        try {
            return DB::transaction(function () use ($source, $user): Collection {
                Workspace::query()->whereKey($source->workspace_id)->lockForUpdate()->firstOrFail();
                $source->load([...self::COLLECTION_RELATIONS, 'navigationNode']);
                $copy = $this->copyCollection($source, $user, mb_substr($source->name, 0, 247).' (Kopie)');
                $this->copyNode($source, $copy);

                return $copy;
            });
        } catch (Throwable $exception) {
            Storage::disk(config('filesystems.content_disk'))->delete($this->copiedFiles);
            throw $exception;
        }
    }

    private function copyCollection(Collection $source, User $user, string $name): Collection
    {
        $copy = $source->replicate();
        if ($source->default_template_id && Article::whereKey($source->default_template_id)->whereNotNull('template_collection_id')->exists()) {
            $copy->default_template_id = null;
        }
        $copy->setRelations([]);
        $copy->name = $name;
        $copy->icon_path = $this->copyFile($source->icon_path);
        $copy->save();
        $properties = [];
        $copies = [];
        $options = [];
        foreach ($source->properties as $property) {
            $new = $property->replicate();
            $new->setRelations([]);
            $new->collection_id = $copy->id;
            $new->save();
            $properties[$property->id] = $new->id;
            $copies[$property->id] = $new;
            foreach ($property->options as $option) {
                $newOption = $option->replicate();
                $newOption->property_id = $new->id;
                $newOption->save();
                $options[$option->id] = $newOption->id;
            }
        }
        foreach ($source->properties as $property) {
            $new = $copies[$property->id];
            if ($property->formula) {
                $formula = $property->formula->replicate();
                $formula->property_id = $new->id;
                $formula->expression = $this->formulas->remapReferences($formula->expression, $properties);
                $formula->save();
            }
            foreach ($property->dependencies as $dependency) {
                $new->dependencies()->forceCreate(['depends_on_property_id' => $properties[$dependency->depends_on_property_id] ?? $dependency->depends_on_property_id, 'dependency_kind' => $dependency->dependency_kind]);
            }
            if ($property->rollup) {
                $rollup = $property->rollup->replicate();
                $rollup->property_id = $new->id;
                $rollup->relation_property_id = $properties[$rollup->relation_property_id] ?? $rollup->relation_property_id;
                $rollup->target_property_id = $properties[$rollup->target_property_id] ?? $rollup->target_property_id;
                $rollup->save();
            }
        }
        foreach ($source->views as $view) {
            $newView = $view->replicate();
            $newView->setRelations([]);
            $newView->collection_id = $copy->id;
            $definition = $view->query_definition;
            if (isset($definition['sorts'])) {
                foreach ($definition['sorts'] as &$sort) {
                    $sort['property_id'] = $properties[$sort['property_id']] ?? $sort['property_id'];
                }
                unset($sort);
            }
            $newView->query_definition = $definition;
            if (isset($view->settings['matching']['fields'])) {
                $settings = $view->settings;
                foreach ($settings['matching']['fields'] as &$field) {
                    $field['property_id'] = $properties[$field['property_id']] ?? $field['property_id'];
                }
                unset($field);
                $newView->settings = $settings;
            }
            $newView->save();
            foreach ($view->columns as $column) {
                $newColumn = $column->replicate();
                $newColumn->view_id = $newView->id;
                $newColumn->property_id = $properties[$column->property_id] ?? null;
                $newColumn->save();
            }
        }
        $articles = [];
        $cells = [];
        foreach ($source->articles as $article) {
            $newArticle = $this->copyArticle($article, $user, $copy->id);
            $articles[$article->id] = $newArticle->id;
            foreach ($article->propertyValues as $value) {
                $newValue = $value->replicate();
                $newValue->setRelations([]);
                $newValue->article_id = $newArticle->id;
                $newValue->property_id = $properties[$value->property_id];
                if ($value->options->isEmpty()) {
                    $newValue->updateTimestamps();
                    $cells[] = $newValue->getAttributes();
                    if (count($cells) === 200) {
                        PropertyValue::query()->insert($cells);
                        $cells = [];
                    }

                    continue;
                }
                $newValue->save();
                $newValue->options()->attach($value->options->map(fn ($option) => $options[$option->id])->all());
            }
        }
        PropertyValue::query()->insert($cells);
        foreach ($source->articles as $article) {
            foreach ($article->outgoingRelations as $relation) {
                $newRelation = $relation->replicate();
                $newRelation->source_article_id = $articles[$article->id];
                $newRelation->target_article_id = $articles[$relation->target_article_id] ?? $relation->target_article_id;
                $newRelation->property_id = $properties[$relation->property_id];
                $newRelation->save();
            }
            foreach ($article->outgoingLinks as $link) {
                $newLink = $link->replicate();
                $newLink->source_article_id = $articles[$article->id];
                $newLink->target_article_id = $articles[$link->target_article_id] ?? $link->target_article_id;
                $newLink->save();
            }
        }

        return $copy;
    }

    public function page(Article $source, User $user): Article
    {
        try {
            return DB::transaction(function () use ($source, $user): Article {
                Workspace::query()->whereKey($source->workspace_id)->lockForUpdate()->firstOrFail();
                $source->load(['document', 'navigationNode']);
                $copy = $this->copyArticle($source, $user, null);
                $copy->update(['title' => mb_substr($source->title, 0, 247).' (Kopie)']);
                $node = $this->copyNode($source, $copy);
                $this->copyPageChildren($source, $node, $user);

                return $copy;
            });
        } catch (Throwable $exception) {
            Storage::disk(config('filesystems.content_disk'))->delete($this->copiedFiles);
            throw $exception;
        }
    }

    public function entry(Article $source, User $user): Article
    {
        try {
            return DB::transaction(function () use ($source, $user): Article {
                Workspace::query()->whereKey($source->workspace_id)->lockForUpdate()->firstOrFail();
                $source = Article::query()->whereKey($source->id)->lockForUpdate()->firstOrFail();
                $source->load(['document', 'propertyValues.options', 'outgoingRelations', 'outgoingLinks']);
                $copy = $this->copyArticle($source, $user, $source->collection_id);
                $copy->update(['title' => mb_substr($source->title, 0, 247).' (Kopie)']);
                foreach ($source->propertyValues as $value) {
                    $newValue = $value->replicate();
                    $newValue->setRelations([]);
                    $newValue->article_id = $copy->id;
                    $newValue->revision = 0;
                    $newValue->save();
                    $newValue->options()->attach($value->options->modelKeys());
                }
                foreach ($source->outgoingRelations as $relation) {
                    $newRelation = $relation->replicate();
                    $newRelation->source_article_id = $copy->id;
                    $newRelation->target_article_id = $relation->target_article_id === $source->id ? $copy->id : $relation->target_article_id;
                    $newRelation->save();
                }
                foreach ($source->outgoingLinks as $link) {
                    $newLink = $link->replicate();
                    $newLink->source_article_id = $copy->id;
                    $newLink->target_article_id = $link->target_article_id === $source->id ? $copy->id : $link->target_article_id;
                    $newLink->save();
                }

                return $copy;
            });
        } catch (Throwable $exception) {
            Storage::disk(config('filesystems.content_disk'))->delete($this->copiedFiles);
            throw $exception;
        }
    }

    private function copyPageChildren(Article $source, NavigationNode $root, User $user): void
    {
        if (! $source->navigationNode) {
            return;
        }
        $children = NavigationNode::query()->where('workspace_id', $source->workspace_id)
            ->orderBy('position')->get(['id', 'parent_id', 'navigable_id', 'navigable_type', 'position'])->groupBy('parent_id');
        $rootId = $source->navigationNode->id;
        $parents = [$rootId];
        $nodes = [];
        for ($i = 0; isset($parents[$i]); $i++) {
            foreach ($children->get($parents[$i], []) as $node) {
                if ($node->id === $rootId || isset($nodes[$node->id])) {
                    continue;
                }
                $nodes[$node->id] = $node;
                if ($node->navigable_type === $source->getMorphClass()) {
                    $parents[] = $node->id;
                }
            }
        }
        if (! $nodes) {
            return;
        }

        $descendants = new EloquentCollection($nodes);
        $descendants->load(['navigable' => function (MorphTo $relation) use ($source): void {
            $relation->morphWith([Article::class => ['document'], Collection::class => self::COLLECTION_RELATIONS]);
            $relation->constrain([
                Article::class => fn ($query) => $query->where('workspace_id', $source->workspace_id),
                Collection::class => fn ($query) => $query->where('workspace_id', $source->workspace_id),
            ]);
        }]);
        $copies = [$rootId => $root->id];
        foreach ($descendants as $node) {
            $child = $node->navigable;
            if (! isset($copies[$node->parent_id]) || ! ($child instanceof Article || $child instanceof Collection)) {
                continue;
            }
            $copy = $child instanceof Article
                ? $this->copyArticle($child, $user, null)
                : $this->copyCollection($child, $user, $child->name);
            $copies[$node->id] = $copy->navigationNode()->forceCreate([
                'workspace_id' => $source->workspace_id,
                'parent_id' => $copies[$node->parent_id],
                'position' => $node->position,
            ])->id;
        }
    }

    private function copyArticle(Article $article, User $user, ?int $collectionId): Article
    {
        $copy = $article->replicate(['slug']);
        $copy->setRelations([]);
        $copy->collection_id = $collectionId;
        $copy->created_by = $user->id;
        $copy->updated_by = $user->id;
        $copy->icon_path = $this->copyFile($article->icon_path);
        $copy->cover_image_path = $article->cover_media_id ? $article->cover_image_path : $this->copyFile($article->cover_image_path);
        $copy->save();
        if ($article->document) {
            $document = $article->document->replicate();
            $document->setRelation('article', $copy);
            $document->article_id = $copy->id;
            $document->content_version = 1;
            $document->save();
        }

        return $copy;
    }

    private function copyNode(Article|Collection $source, Article|Collection $copy): NavigationNode
    {
        $parentId = $source->navigationNode?->parent_id;

        return $copy->navigationNode()->forceCreate(['workspace_id' => $source->workspace_id, 'parent_id' => $parentId, 'position' => ($source->workspace->navigationNodes()->where('parent_id', $parentId)->max('position') ?? -1) + 1]);
    }

    private function copyFile(?string $path): ?string
    {
        if (! $path) {
            return null;
        }
        $newPath = dirname($path).'/'.Str::uuid().'.'.pathinfo($path, PATHINFO_EXTENSION);
        if (! Storage::disk(config('filesystems.content_disk'))->copy($path, $newPath)) {
            throw new RuntimeException('Eine Bilddatei konnte nicht kopiert werden.');
        }
        $this->copiedFiles[] = $newPath;

        return $newPath;
    }
}
