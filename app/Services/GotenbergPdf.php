<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use InvalidArgumentException;
use RuntimeException;

class GotenbergPdf
{
    /**
     * Render self-contained HTML and its uploaded assets as a PDF.
     *
     * @param  array<string, string>  $assets  File names mapped to their bytes.
     */
    public function render(string $html, array $assets = []): string
    {
        $url = config('services.gotenberg.url');
        $username = config('services.gotenberg.username');
        $password = config('services.gotenberg.password');
        if (! is_string($url) || blank($url) || ! is_string($username) || blank($username) || ! is_string($password) || blank($password)) {
            throw new RuntimeException('Der PDF-Dienst ist nicht konfiguriert.');
        }

        $request = Http::accept('application/pdf')->withBasicAuth($username, $password)->connectTimeout(5)->timeout(65)
            ->attach('files', $html, 'index.html', ['Content-Type' => 'text/html; charset=UTF-8']);
        foreach ($assets as $name => $contents) {
            if ($name === 'index.html' || ! preg_match('/\A[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}\z/', $name)) {
                throw new InvalidArgumentException('Ungültiger Dateiname für PDF-Ressource.');
            }
            $request->attach('files', $contents, $name);
        }

        $fields = ['paperSize' => 'A4', 'printBackground' => 'true', 'preferCssPageSize' => 'true'];
        $response = $request->post(rtrim($url, '/').'/forms/chromium/convert/html', $fields)->throw();
        $pdf = $response->body();
        if (! str_starts_with($pdf, '%PDF-')) {
            throw new RuntimeException('Der PDF-Dienst hat keine gültige PDF-Datei zurückgegeben.');
        }

        return $pdf;
    }
}
