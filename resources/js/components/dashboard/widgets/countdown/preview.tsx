import { Hourglass } from 'lucide-react';

export const countdownPreview = {
    label: 'Countdown',
    icon: Hourglass,
    description: 'Zeige die verbleibende Zeit bis zu einem Termin an.',
    preview: (
        <div className="space-y-3 text-center">
            <strong>Bis zum Treffen</strong>
            <div className="flex justify-center gap-4">
                {['Tage', 'Stunden', 'Minuten'].map((unit, i) => (
                    <div key={unit}>
                        <div className="text-2xl font-semibold tabular-nums">{['12', '04', '36'][i]}</div>
                        <span className="text-muted-foreground">{unit}</span>
                    </div>
                ))}
            </div>
        </div>
    ),
};
