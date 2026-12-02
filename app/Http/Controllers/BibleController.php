<?php

namespace App\Http\Controllers;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class BibleController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $data = $request->validate([
            'kind' => ['required', Rule::in(['books', 'schema', 'verses'])],
            'translation' => ['required', Rule::in(['de', 'en', 'fr'])],
            'book' => ['required_if:kind,verses', 'string', 'regex:/^[a-z0-9_-]+$/i', 'max:40'],
            'chapter' => ['required_if:kind,verses', 'integer', 'min:1', 'max:200'],
            'start' => ['required_if:kind,verses', 'integer', 'min:1', 'max:200'],
            'end' => ['required_if:kind,verses', 'integer', 'min:1', 'max:200', 'gte:start'],
        ]);
        $path = $data['kind'];
        if ($path === 'verses') {
            $path .= '/'.$data['book'].'/'.$data['chapter'].':'.$data['start'].'-'.$data['end'];
        }
        try {
            $response = Http::timeout(5)->acceptJson()->get(rtrim(config('services.bible.url'), '/').'/'.$path, ['translation' => $data['translation']]);
            if (! $response->successful()) {
                throw ValidationException::withMessages(['reference' => 'Die Bibelstelle konnte nicht geladen werden.']);
            }
            $body = $response->json();
            if (($body['translation'] ?? null) !== $data['translation']) {
                return response()->json(['message' => 'Die Übersetzung ist nicht verfügbar.'], 502);
            }

            return response()->json($body);
        } catch (ConnectionException $exception) {
            return response()->json(['message' => 'Die Bibel-API ist nicht erreichbar.'], 503);
        }
    }
}
