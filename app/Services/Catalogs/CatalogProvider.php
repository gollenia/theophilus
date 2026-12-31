<?php

namespace App\Services\Catalogs;

interface CatalogProvider
{
    public function code(): string;

    public function revision(): string;

    public function name(): string;

    /** @return array<int, array<string, mixed>> */
    public function fields(): array;

    // Entries keyed by permanent IDs, including retired entries marked deleted.
    /** @return array<array-key, array<string, mixed>> */
    public function entries(): array;
}
