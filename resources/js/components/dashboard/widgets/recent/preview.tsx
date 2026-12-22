import type { TFunction } from 'i18next';
import { Clock3 } from 'lucide-react';
import { PageListPreview } from '../PageListPreview';
export function recentPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('recent'),
        icon: Clock3,
        description: tDash('recentHint'),
        preview: (
            <PageListPreview icon={Clock3} items={[tDash('meetingNotes'), tDash('weekly'), tDash('readingList')]} />
        ),
    };
}
