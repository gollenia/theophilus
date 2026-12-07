<?php

namespace App\Services;

use App\Models\Collection;
use InvalidArgumentException;

class CollectionChartData
{
    public function __construct(private FormulaService $formulaService) {}

    /** @return array{properties: mixed, entries: mixed} */
    public function forCollection(Collection $collection): array
    {
        $collection->loadMissing(['properties.options', 'properties.formula', 'articles.propertyValues.options', 'articles.propertyValues.person:id,name', 'articles.outgoingRelations.targetArticle']);
        foreach ($collection->articles as $article) {
            $results = [];
            foreach ($collection->properties->where('type', 'formula') as $property) {
                try {
                    $results[$property->id] = ['value' => $property->formula ? $this->formulaService->evaluate($property->formula->expression, $collection, $article) : null, 'error' => null];
                } catch (InvalidArgumentException $exception) {
                    $results[$property->id] = ['value' => null, 'error' => 'Fehler'];
                }
            }
            $article->setAttribute('formula_results', $results);
        }

        return ['properties' => $collection->properties, 'entries' => $collection->articles];
    }
}
