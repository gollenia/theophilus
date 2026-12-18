<?php

namespace App\Services;

use App\Models\Article;
use App\Models\Collection;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class DuplicateTreeItem
{
    /** @var list<string> */
    private array $copiedFiles = [];

    public function __construct(private FormulaService $formulas) {}

    public function collection(Collection $source, User $user): Collection
    {
        try {
            return DB::transaction(function () use ($source, $user): Collection {
                Workspace::query()->whereKey($source->workspace_id)->lockForUpdate()->firstOrFail();
                $source->load(['properties.options', 'properties.formula', 'properties.dependencies', 'properties.rollup', 'views.columns', 'articles.document', 'articles.propertyValues.options', 'articles.outgoingRelations', 'articles.outgoingLinks', 'navigationNode']);
                $copy = $source->replicate();
                $copy->setRelations([]);
                $copy->name = mb_substr($source->name, 0, 247).' (Kopie)';
                $copy->icon_path = $this->copyFile($source->icon_path);
                $copy->save();
                $this->copyNode($source, $copy);
                $properties = [];
                $options = [];
                foreach ($source->properties as $property) {
                    $new = $property->replicate();
                    $new->setRelations([]);
                    $new->collection_id = $copy->id;
                    $new->save();
                    $properties[$property->id] = $new->id;
                    foreach ($property->options as $option) {
                        $newOption = $option->replicate();
                        $newOption->property_id = $new->id;
                        $newOption->save();
                        $options[$option->id] = $newOption->id;
                    }
                }
                foreach ($source->properties as $property) {
                    $new = $copy->properties()->findOrFail($properties[$property->id]);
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
                    $newView->save();
                    foreach ($view->columns as $column) {
                        $newColumn = $column->replicate();
                        $newColumn->view_id = $newView->id;
                        $newColumn->property_id = $properties[$column->property_id] ?? null;
                        $newColumn->save();
                    }
                }
                $articles = [];
                foreach ($source->articles as $article) {
                    $newArticle = $this->copyArticle($article, $user, $copy->id);
                    $articles[$article->id] = $newArticle->id;
                    foreach ($article->propertyValues as $value) {
                        $newValue = $value->replicate();
                        $newValue->setRelations([]);
                        $newValue->article_id = $newArticle->id;
                        $newValue->property_id = $properties[$value->property_id];
                        $newValue->save();
                        $newValue->options()->sync($value->options->map(fn ($option) => $options[$option->id])->all());
                    }
                }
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
            });
        } catch (Throwable $exception) {
            Storage::disk(config('filesystems.content_disk'))->delete($this->copiedFiles);
            throw $exception;
        }
    }

    public function page(Article $source, User $user): Article
    {
        try {
            return DB::transaction(function () use ($source, $user): Article {
                Workspace::query()->whereKey($source->workspace_id)->lockForUpdate()->firstOrFail();
                $source->load(['document', 'navigationNode']);
                $copy = $this->copyArticle($source, $user, null);
                $copy->update(['title' => mb_substr($source->title, 0, 247).' (Kopie)']);
                $this->copyNode($source, $copy);
                $this->copyPageChildren($source, $copy, $user);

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
                    $newValue->options()->sync($value->options->modelKeys());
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

    private function copyPageChildren(Article $source, Article $copy, User $user): void
    {
        foreach ($source->navigationNode?->children()->with('navigable')->get() ?? [] as $node) {
            if ($node->navigable instanceof Article) {
                $child = $node->navigable;
                $child->load(['document', 'navigationNode']);
                $newChild = $this->copyArticle($child, $user, null);
                $newChild->navigationNode()->forceCreate(['workspace_id' => $copy->workspace_id, 'parent_id' => $copy->navigationNode->id, 'position' => $node->position]);
                $this->copyPageChildren($child, $newChild, $user);
            } elseif ($node->navigable instanceof Collection) {
                $newCollection = $this->collection($node->navigable, $user);
                $newCollection->update(['name' => $node->navigable->name]);
                $newCollection->navigationNode->update(['parent_id' => $copy->navigationNode->id, 'position' => $node->position]);
            }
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
            $document->article_id = $copy->id;
            $document->content_version = 1;
            $document->save();
        }

        return $copy;
    }

    private function copyNode(Article|Collection $source, Article|Collection $copy): void
    {
        $parentId = $source->navigationNode?->parent_id;
        $copy->navigationNode()->forceCreate(['workspace_id' => $source->workspace_id, 'parent_id' => $parentId, 'position' => ($source->workspace->navigationNodes()->where('parent_id', $parentId)->max('position') ?? -1) + 1]);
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
