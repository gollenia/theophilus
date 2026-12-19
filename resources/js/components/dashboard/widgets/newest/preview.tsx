import { FilePlus2 } from 'lucide-react';
import { PageListPreview } from '../PageListPreview';
export const newestPreview = {
    label: 'Neueste Seiten',
    icon: FilePlus2,
    description: 'Sieh auf einen Blick, welche Seiten neu hinzugekommen sind.',
    preview: <PageListPreview icon={FilePlus2} items={['Kapitel 3', 'Kapitel 2', 'Kapitel 1']} />,
};
