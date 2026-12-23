import { Sigma } from 'lucide-react';
import { type ComponentProps, lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { InspectorSection } from '@/components/ui/inspector-section';

const FormulaInput = lazy(() => import('./FormulaInput'));
export function FormulaEditor(props: ComponentProps<typeof FormulaInput>) {
    const { t } = useTranslation('collections');
    return (
        <InspectorSection title={t('formula')} icon={<Sigma />}>
            <Suspense fallback={<div className="h-40 animate-pulse rounded-lg bg-muted" />}>
                <FormulaInput {...props} />
            </Suspense>
        </InspectorSection>
    );
}
