import type { TFunction } from 'i18next';
import { Bookmark, Globe, Library } from 'lucide-react';

export function bookmarksPreview(tDash: TFunction<'dashboard'>) {
    return {
        label: tDash('bookmarks'),
        icon: Bookmark,
        description: tDash('bookmarksHint'),
        preview: (
            <div className="space-y-2">
                <div className="flex items-center gap-2">
                    <Globe className="size-4 text-sky-600" />
                    Wikipedia
                </div>
                <div className="flex items-center gap-2">
                    <Library className="size-4 text-amber-600" />
                    {tDash('onlineLibrary')}
                </div>
            </div>
        ),
    };
}
