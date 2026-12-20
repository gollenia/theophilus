<?php

namespace App\Services\Calendar;

use App\Models\User;
use Carbon\CarbonImmutable;

interface CalendarEventSource
{
    /** @return iterable<CalendarEntry> Entries visible to this user overlapping [start, end). */
    public function entries(User $user, CarbonImmutable $start, CarbonImmutable $end): iterable;
}
