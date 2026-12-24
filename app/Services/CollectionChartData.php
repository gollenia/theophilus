<?php

namespace App\Services;

use App\Models\Collection;

class CollectionChartData
{
    public function __construct(private FormulaService $formulaService) {}

    /** @return array{properties: mixed, entries: mixed} */
    public function forCollection(Collection $collection): array
    {
        $collection->loadMissing(['properties.options', 'properties.formula', 'articles.propertyValues.options', 'articles.propertyValues.person:id,name', 'articles.outgoingRelations.targetArticle']);
        $this->formulaService->populateResults($collection, $collection->articles);

        return ['properties' => $collection->properties, 'entries' => $collection->articles];
    }
}
