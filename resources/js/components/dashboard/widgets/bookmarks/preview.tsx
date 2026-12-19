import { Bookmark, Globe, Library } from 'lucide-react';

export const bookmarksPreview = {
    label: 'Lesezeichen',
    icon: Bookmark,
    description: 'Sammle Links zu häufig besuchten Webseiten.',
    preview: (
        <div className="space-y-2">
            <div className="flex items-center gap-2">
                <Globe className="size-4 text-sky-600" />
                Wikipedia
            </div>
            <div className="flex items-center gap-2">
                <Library className="size-4 text-amber-600" />
                Online-Bibliothek
            </div>
        </div>
    ),
};
