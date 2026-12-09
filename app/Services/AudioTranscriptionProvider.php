<?php

namespace App\Services;

interface AudioTranscriptionProvider
{
    public function transcribe(string $path, string $filename, string $apiKey): string;
}
