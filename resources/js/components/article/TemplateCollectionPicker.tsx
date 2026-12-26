import { router } from '@inertiajs/react';
import { ListTree } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { InspectorSection } from '@/components/ui/inspector-section';
import { PagePicker } from '@/components/workspace/PagePicker';
import { collection as bindCollection } from '@/routes/templates';

export function TemplateCollectionPicker({
    workspace,
    article,
    collections,
    canEdit,
}: {
    workspace: string;
    article: { id: number; template_collection_id?: number | null };
    collections: { id: number; name: string }[];
    canEdit: boolean;
}) {
    const { t } = useTranslation('editor');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const current = article.template_collection_id ?? null;
    function change(value: string) {
        const next = value === 'none' ? null : Number(value);
        if (saving || current === next) return;
        setSaving(true);
        setError('');
        router.patch(
            bindCollection.url({ workspace, article }),
            { collection_id: next, previous_id: current },
            {
                preserveScroll: true,
                only: ['article', 'templateBinding', 'templates'],
                onError: (errors) => setError(errors.collection_id || t('templateBindingFailed')),
                onFinish: () => setSaving(false),
            },
        );
    }
    return (
        <InspectorSection title={t('collection')} icon={<ListTree />}>
            <div className="space-y-2">
                <PagePicker
                    label={t('collection')}
                    value={current?.toString() ?? 'none'}
                    disabled={!canEdit || saving}
                    options={[
                        { value: 'none', label: t('templateNoCollection') },
                        ...collections.map((item) => ({ value: String(item.id), label: item.name })),
                    ]}
                    searchPlaceholder={t('templateCollectionSearch')}
                    onChange={change}
                />
                <p className="text-xs text-muted-foreground">{t('templateCollectionHint')}</p>
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
            </div>
        </InspectorSection>
    );
}
