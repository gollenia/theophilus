import { ArrowRightLeft, Binary } from 'lucide-react';

export const hexConverterPreview = {
    label: 'Hex-Dezimal-Umrechner',
    icon: Binary,
    description: 'Rechne zwischen hexadezimalen und dezimalen Zahlen um.',
    preview: (
        <div className="flex items-center justify-between gap-2 font-mono">
            <span className="flex-1 rounded border p-2">0xFF</span>
            <ArrowRightLeft className="size-4 text-muted-foreground" />
            <span className="flex-1 rounded border p-2">255</span>
        </div>
    ),
};
