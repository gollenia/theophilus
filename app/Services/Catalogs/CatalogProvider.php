<?php

namespace App\Services\Catalogs;

interface CatalogProvider
{
    public function code(): string;

    public function name(): string;

    public function fields(): array;

    /** Entries keyed by permanent IDs, including retired entries marked deleted. */
    public function entries(): array;
}
