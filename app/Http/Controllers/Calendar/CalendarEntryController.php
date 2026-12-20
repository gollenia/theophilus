<?php

namespace App\Http\Controllers\Calendar;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\Calendar\CalendarEventSource;
use Carbon\CarbonImmutable;
use Illuminate\Container\Attributes\Tag;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class CalendarEntryController extends Controller
{
    /** @param iterable<CalendarEventSource> $sources */
    public function __construct(#[Tag(CalendarEventSource::class)] private readonly iterable $sources) {}

    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $data = $request->validate([
            'start' => ['required', 'date_format:Y-m-d'],
            'end' => ['required', 'date_format:Y-m-d', 'after:start'],
            'timezone' => ['sometimes', 'timezone'],
        ]);
        $start = CarbonImmutable::parse($data['start'], $data['timezone'] ?? 'UTC');
        $end = CarbonImmutable::parse($data['end'], $start->timezone);
        if ($start->diffInDays($end) > 400) {
            throw ValidationException::withMessages(['end' => 'Der Zeitraum darf höchstens 400 Tage umfassen.']);
        }

        $entries = [];
        foreach ($this->sources as $source) {
            foreach ($source->entries($user, $start, $end) as $entry) {
                $entries[] = $entry;
            }
        }

        return response()->json(['entries' => $entries])->header('Cache-Control', 'private, no-store');
    }
}
