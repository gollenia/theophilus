<?php

namespace App\Services;

use DOMDocument;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class IconResponse
{
    public function show(string $path): Response|StreamedResponse
    {
        $storage = Storage::disk(config('filesystems.content_disk'));
        $headers = ['Cache-Control' => 'private, no-cache', 'X-Content-Type-Options' => 'nosniff'];
        if (strtolower(pathinfo($path, PATHINFO_EXTENSION)) !== 'svg') {
            return $storage->response($path, headers: $headers);
        }

        $headers['Content-Type'] = 'image/svg+xml';
        $headers['Content-Security-Policy'] = "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:";
        $contents = $storage->get($path);
        if (! is_string($contents)) {
            abort(404);
        }
        $previous = libxml_use_internal_errors(true);
        try {
            $document = new DOMDocument;
            $loaded = $document->loadXML($contents, LIBXML_NONET);
            $root = $document->documentElement;
            if ($loaded && $root !== null && $root->localName === 'svg' && $root->namespaceURI === null) {
                $root->setAttributeNS('http://www.w3.org/2000/xmlns/', 'xmlns', 'http://www.w3.org/2000/svg');
                $contents = $document->saveXML() ?: $contents;
            }
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previous);
        }

        return response($contents, 200, $headers);
    }
}
