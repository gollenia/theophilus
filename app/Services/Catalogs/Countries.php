<?php

namespace App\Services\Catalogs;

use Illuminate\Support\Facades\File;

final class Countries implements CatalogProvider
{
    public function code(): string
    {
        return 'countries';
    }

    public function revision(): string
    {
        return File::get(public_path('build/countries/revision.txt'));
    }

    public function name(): string
    {
        return __('catalog.countries');
    }

    public function fields(): array
    {
        return [['key' => 'iso_code', 'type' => 'text', 'label' => __('catalog.iso_code')]];
    }

    public function entries(): array
    {
        $countries = File::json(public_path('build/countries/catalog.json'));
        $items = [];
        foreach ($countries as $code => $country) {
            $aliases = match ($code) {
                'US' => ['USA'],
                'GB' => ['UK'],
                default => [],
            };
            $items[$code] = [
                'names' => ['de' => $country['de'], 'en' => $country['en']],
                'synonyms' => ['de' => [$code, ...$aliases], 'en' => [$code, $country['original'], ...$aliases]],
                'image' => '/build/countries/'.$code.'.svg',
                'values' => ['iso_code' => $code],
                'deleted' => false,
            ];
        }

        return $items;
    }
}
