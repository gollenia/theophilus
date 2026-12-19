import { Clock3 } from 'lucide-react';
import { PageListPreview } from '../PageListPreview';
export const recentPreview = {
    label: 'Zuletzt verwendet',
    icon: Clock3,
    description: 'Kehre zu deinen zuletzt geöffneten Dokumenten zurück.',
    preview: <PageListPreview icon={Clock3} items={['Gesprächsnotizen', 'Wochenplan', 'Leseliste']} />,
};
