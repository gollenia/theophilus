import { Circle, Columns3, ListChecks } from 'lucide-react';
import { PageListPreview } from '../PageListPreview';

export const tasksPreview = {
    label: 'Meine Aufgaben',
    icon: ListChecks,
    description: 'Deine offenen Aufgaben abhaken und neue hinzufügen.',
    preview: <PageListPreview icon={Circle} items={['Predigt vorbereiten', 'Treffen planen', 'Material bestellen']} />,
};

export const taskKanbanPreview = {
    label: 'Aufgaben-Kanban',
    icon: Columns3,
    description: 'Deine Aufgaben in diesem Workspace nach Status gruppieren und per Drag-and-drop verschieben.',
    preview: (
        <div className="grid grid-cols-3 gap-1 text-[10px]">
            {['Anstehend', 'In Arbeit', 'Erledigt'].map((status) => (
                <div key={status} className="space-y-1 rounded bg-muted p-1">
                    <strong>{status}</strong>
                    <div className="h-6 rounded border bg-card" />
                    {status === 'Anstehend' && <div className="h-6 rounded border bg-card" />}
                </div>
            ))}
        </div>
    ),
};
