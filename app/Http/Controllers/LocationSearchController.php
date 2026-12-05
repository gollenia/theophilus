<?php

namespace App\Http\Controllers;

use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class LocationSearchController extends Controller
{
    public function __invoke(Request $request, Workspace $workspace): JsonResponse
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->exists(), 403);
        $data = $request->validate(['q' => ['required', 'string', 'min:2', 'max:200']]);
        $key = 'nominatim:'.hash('sha256', mb_strtolower($data['q']));
        $results = Cache::get($key);
        if ($results === null) {
            abort_unless(Cache::add('nominatim:rate-limit', true, 2), 429);
            try {
                $response = Http::timeout(8)->withUserAgent('Theophilus/1.0 ('.config('app.url').')')->acceptJson()->get(config('services.nominatim.url'), ['q' => $data['q'], 'format' => 'jsonv2', 'limit' => 5]);
                if (! $response->successful()) {
                    return response()->json(['message' => 'Ortssuche vorübergehend nicht verfügbar.'], 503);
                }
                $locations = $response->json();
                if (! is_array($locations)) {
                    throw new \UnexpectedValueException('Invalid location search response.');
                }
                $results = collect($locations)->map(fn (array $item): array => ['label' => $item['display_name'], 'latitude' => (float) $item['lat'], 'longitude' => (float) $item['lon']])->all();
                Cache::put($key, $results, now()->addDay());
            } catch (\Throwable $exception) {
                report($exception);

                return response()->json(['message' => 'Ortssuche vorübergehend nicht verfügbar.'], 503);
            }
        }

        return response()->json(['data' => $results]);
    }
}
