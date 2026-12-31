<?php

namespace App\Services\Catalogs;

use Illuminate\Support\Facades\File;

final class Ingredients implements CatalogProvider
{
    public function code(): string
    {
        return 'ingredients';
    }

    public function revision(): string
    {
        return File::get(public_path('build/ingredients/revision.txt'));
    }

    public function name(): string
    {
        return __('catalog.ingredients');
    }

    public function fields(): array
    {
        return array_map(fn ($key) => ['key' => $key, 'type' => 'text', 'reference' => 'self', 'label' => __('catalog.'.$key)], ['family', 'parent']);
    }

    public function entries(): array
    {
        $path = public_path('build/ingredients/');
        $catalog = json_decode(File::get($path.'catalog.json'), true, flags: JSON_THROW_ON_ERROR);
        $retired = json_decode(File::get(resource_path('catalogs/ingredients/retired.json')), true, flags: JSON_THROW_ON_ERROR);
        $raw = $catalog['entries'] + $retired;
        $icons = array_flip(scandir($path));
        $result = [];
        foreach ($raw as $code => $entry) {
            $image = $code;
            while ($image && ! isset($icons[$image.'.webp'])) {
                $image = $raw[$image]['parent'] ?? null;
            }
            $names = [];
            $synonyms = [];
            foreach ($entry['names'] as $locale => $translation) {
                if (! empty($translation['synonyms'])) {
                    $synonyms[$locale] = $translation['synonyms'];
                }
                if (isset($translation['name'])) {
                    $names[$locale] = $translation['name'];
                }
            }
            $result[$code] = ['names' => $names, 'synonyms' => $synonyms, 'image' => $image ? '/build/ingredients/'.$image.'.webp' : null,
                'values' => array_intersect_key($entry, array_flip(['family', 'parent'])), 'deleted' => isset($retired[$code])];
        }

        return $result;
    }
}
