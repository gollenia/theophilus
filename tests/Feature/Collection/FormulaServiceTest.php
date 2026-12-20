<?php

use App\Models\Article;
use App\Models\Workspace;
use App\Services\FormulaService;

function formulaFixture(): array
{
    $workspace = Workspace::query()->create(['name' => 'Test', 'slug' => 'test']);
    $collection = $workspace->collections()->create(['name' => 'Test']);
    $article = Article::query()->forceCreate(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Test']);
    $property = $collection->properties()->create(['name' => 'Number', 'key' => 'number', 'type' => 'number']);

    return [$collection, $article, $property, new FormulaService];
}

test('calculates numeric, text and boolean results with stable property ids', function () {
    [$collection, $article, $property, $service] = formulaFixture();
    $article->propertyValues()->forceCreate(['property_id' => $property->id, 'value_number' => 4]);
    $id = $property->id;
    expect($service->validate("prop($id) + prop($id)", $collection))->toBe([$id]);
    expect($service->evaluate("(prop($id) + 2) * 3", $collection, $article))->toEqual(18);
    expect($service->evaluate("prop($id) > 3 ? 'yes' : 'no'", $collection, $article))->toBe('yes');
    expect($service->evaluate("prop($id) == 4", $collection, $article))->toBeTrue();
    $property->update(['name' => 'Renamed']);
    expect($service->evaluate("prop($id)", $collection, $article))->toEqual(4);
});

test('calculates aggregates', function (string $expression, float $expected) {
    [$collection, $article, , $service] = formulaFixture();
    expect($service->evaluate($expression, $collection, $article))->toEqual($expected);
})->with([['avg(1, 2, 6)', 3.0], ['median(9, 1, 4)', 4.0], ['median(1, 2, 8, 9)', 5.0], ['min(3, 1, 5)', 1.0], ['max(3, 1, 5)', 5.0]]);

test('handles missing values and preserves false and zero', function () {
    [$collection, $article, $property, $service] = formulaFixture();
    $id = $property->id;
    expect($service->evaluate("has_value($id) ? prop($id) : 7", $collection, $article))->toBe(7);
    expect(fn () => $service->evaluate("prop($id) + 1", $collection, $article))->toThrow(InvalidArgumentException::class);
    $article->propertyValues()->forceCreate(['property_id' => $id, 'value_number' => 0]);
    expect($service->evaluate("has_value($id)", $collection, $article))->toBeTrue();
});

test('rejects invalid expressions, unsafe operations and calculation errors', function (string $expression) {
    [$collection, $article, , $service] = formulaFixture();
    expect(fn () => $service->evaluate($expression, $collection, $article))->toThrow(InvalidArgumentException::class);
})->with(['1 +', 'constant("PHP_VERSION")', '1..1000000', '1 / 0', 'avg()', 'median(1, "x")', 'prop(1 + 1)', '[1, 2]']);

test('rejects foreign and formula properties and articles', function () {
    [$collection, $article, $property, $service] = formulaFixture();
    $other = $collection->workspace->collections()->create(['name' => 'Other']);
    $foreign = $other->properties()->create(['name' => 'Other', 'key' => 'other', 'type' => 'number']);
    $formula = $collection->properties()->create(['name' => 'Formula', 'key' => 'formula', 'type' => 'formula']);
    expect(fn () => $service->validate("prop($foreign->id)", $collection))->toThrow(InvalidArgumentException::class);
    expect(fn () => $service->validate("has_value($formula->id)", $collection))->toThrow(InvalidArgumentException::class);
    expect(fn () => $service->evaluate("prop($property->id)", $other, $article))->toThrow(InvalidArgumentException::class);
});
