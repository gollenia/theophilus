import { Sigma } from 'lucide-react';

export const metricPreview = {
    label: 'Kennzahl',
    icon: Sigma,
    description: 'Zeige Anzahl, Summe, Durchschnitt, Minimum oder Maximum aus einer gefilterten Sammlung.',
    preview: (
        <div className="space-y-1 text-center">
            <p className="text-muted-foreground">Wanderungen</p>
            <p className="text-3xl font-semibold tabular-nums">
                248,5 <span className="text-base">km</span>
            </p>
            <p className="text-muted-foreground">Summe · Strecke</p>
        </div>
    ),
};
