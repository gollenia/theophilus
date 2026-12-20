import { CloudSun } from 'lucide-react';

export const weatherPreview = {
    label: 'Wetter',
    icon: CloudSun,
    description: 'Aktuelles Wetter oder eine Fünf-Tage-Vorschau für deine Stadt.',
    preview: (
        <div className="flex items-center justify-between gap-4">
            <div>
                <span className="text-muted-foreground">Wien</span>
                <div className="text-3xl font-semibold">18°</div>
            </div>
            <CloudSun className="size-10 text-sky-500" />
        </div>
    ),
};
