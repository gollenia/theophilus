<?php

namespace App\Mcp\Support;

class LucideIcons
{
    /** @return list<string> */
    public function names(): array
    {
        return json_decode((string) file_get_contents(__DIR__.'/lucide-icons.json'), true, 512, JSON_THROW_ON_ERROR);
    }
}
