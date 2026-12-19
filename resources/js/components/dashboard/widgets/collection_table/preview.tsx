import { Table2 } from 'lucide-react';

export const collectionTablePreview = {
    label: 'Sammlungstabelle',
    icon: Table2,
    description: 'Blende ausgewählte Spalten einer Sammlung ein.',
    preview: (
        <div className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2">
            <strong>Buch</strong>
            <strong>Status</strong>
            {['Genesis', 'Exodus', 'Levitikus'].map((title, i) => (
                <div className="contents" key={title}>
                    <span>{title}</span>
                    <span className={i === 0 ? 'rounded bg-emerald-500/15 px-2' : 'rounded bg-sky-500/15 px-2'}>
                        {i === 0 ? 'Gelesen' : 'Offen'}
                    </span>
                </div>
            ))}
        </div>
    ),
};
