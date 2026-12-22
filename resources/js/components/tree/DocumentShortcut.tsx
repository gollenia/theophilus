import { useTranslation } from 'react-i18next';
import { ContextMenuShortcut } from '@/components/ui/context-menu';
import { useShortcutModifier } from '@/components/workspace/useShortcutModifier';

export function DocumentShortcut({ keys }: { keys: string }) {
    const { t } = useTranslation('workspace');
    const modifier = useShortcutModifier();

    return (
        <ContextMenuShortcut title={t('tree.shortcut')}>
            {modifier}+{keys}
        </ContextMenuShortcut>
    );
}
