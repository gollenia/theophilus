import { CalendarDays } from 'lucide-react';

export const miniCalendarPreview = {
    label: 'Minikalender',
    icon: CalendarDays,
    description: 'Zeige den aktuellen Monat und blättere durch den Kalender.',
    preview: (
        <div className="space-y-2 text-center">
            <p className="font-medium">Kalender</p>
            <div className="grid grid-cols-7 gap-1 text-muted-foreground">
                {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((day) => (
                    <span key={day}>{day}</span>
                ))}
                {Array.from({ length: 14 }, (_, index) => index + 1).map((day) => (
                    <span key={day}>{day}</span>
                ))}
            </div>
        </div>
    ),
};
