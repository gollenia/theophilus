<?php

namespace App\Services\Calendar;

/** All-day values are local YYYY-MM-DD dates, timed values are ISO 8601 instants. End is exclusive. */
final readonly class CalendarEntry
{
    public function __construct(
        public string $id,
        public string $type,
        public string $title,
        public string $start,
        public string $end,
        public bool $allDay,
        public string $url,
        public string $color,
    ) {}
}
