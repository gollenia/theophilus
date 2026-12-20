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
            'kind' => ['required', Rule::in(['translations', 'books', 'schema', 'verses', 'verse-of-the-day'])],
            'translation' => ['required_unless:kind,translations', Rule::in(['sch_esword', 'bsb_esword', 'fra_esword', 'sbl_esword', 'wlc_esword'])],
            'book' => ['required_if:kind,verses', 'string', 'regex:/^[a-z0-9_-]+$/i', 'max:40'],
            'chapter' => ['required_if:kind,verses', 'integer', 'min:1', 'max:200'],
            'start' => ['required_if:kind,verses', 'integer', 'min:1', 'max:200'],
            'end' => ['required_if:kind,verses', 'integer', 'min:1', 'max:200', 'gte:start'],
            'date' => ['required_if:kind,verse-of-the-day', 'date_format:Y-m-d'],
            'original' => ['sometimes', 'boolean'],
        ]);
        $path = $data['kind'];
        if ($path === 'verses') {
            $path .= '/'.$data['book'].'/'.$data['chapter'].':'.$data['start'].'-'.$data['end'];
        }
        try {
            $query = isset($data['translation']) ? ['translation' => $data['translation']] : [];
            if ($data['kind'] === 'verse-of-the-day') {
                $query['date'] = $data['date'];
                $query['original'] = $request->boolean('original') ? 'true' : 'false';
            }
            $response = Http::timeout(5)->acceptJson()->get(rtrim(config('services.bible.url'), '/').'/'.$path, $query);
            if (! $response->successful()) {
                if ($data['kind'] === 'verse-of-the-day' && $response->status() === 404) {
                    return response()->json(['message' => 'Der Tagesvers ist in der gewählten Übersetzung oder Ursprache nicht verfügbar.'], 404);
                }
                throw ValidationException::withMessages(['reference' => 'Die Bibelstelle konnte nicht geladen werden.']);
            }
            $body = $response->json();
            $translation = $data['kind'] === 'verse-of-the-day' ? ($body['passage']['translation'] ?? null) : ($body['translation'] ?? null);
            if ($data['kind'] !== 'translations' && $translation !== $data['translation']) {
                return response()->json(['message' => 'Die Übersetzung ist nicht verfügbar.'], 502);
            }

            return response()->json($body);
        } catch (ConnectionException $exception) {
            return response()->json(['message' => 'Die Bibel-API ist nicht erreichbar.'], 503);
        }
    }
}
