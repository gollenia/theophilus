import { usePage } from '@inertiajs/react';

type Template = { id: number; title: string; template_collection_id?: number | null };

export function useAvailableTemplates(collectionId?: number | null) {
    const templates = (usePage().props.templates ?? []) as Template[];
    return templates.filter(
        (template) => template.template_collection_id == null || template.template_collection_id === collectionId,
    );
}
