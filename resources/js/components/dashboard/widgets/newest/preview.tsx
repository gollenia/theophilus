import type { TFunction } from 'i18next';
import { FilePlus2 } from 'lucide-react';
import { PageListPreview } from '../PageListPreview';
export function newestPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('newest'),
        icon: FilePlus2,
        description: tDash('newestHint'),
        preview: <PageListPreview icon={FilePlus2} items={[tDash('chapter3'), tDash('chapter2'), tDash('chapter1')]} />,
    };
}
