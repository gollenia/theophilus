import { useTranslation } from 'react-i18next';

export function useShortcutModifier() {
    const { t } = useTranslation('navigation');
    const apple =
        typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
    return apple ? '⌘' : t('control');
}
