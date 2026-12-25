import { useTranslation } from 'react-i18next';
import { IllustratedEmptyState } from '@/components/ui/illustrated-empty-state';
import reading from '../../../images/undraw_relaxed-reading_wfkr.svg';

export function EmptyTaskList({ compact = false }: { compact?: boolean }) {
    const { t } = useTranslation('planning');

    return (
        <IllustratedEmptyState
            image={reading}
            width={925}
            height={641}
            label={t('noOpenTasks')}
            size={compact ? 'compact' : 'large'}
        />
    );
}
